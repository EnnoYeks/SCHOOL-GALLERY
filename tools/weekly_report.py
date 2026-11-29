"""Create a weekly admin report from real, aggregate Supabase data.

No student identities or private report narratives are queried. R2 storage
usage is intentionally omitted unless an authoritative metric is available.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    from supabase import create_client
except Exception:  # pragma: no cover - optional dependency for local setup
    create_client = None  # type: ignore[assignment]


def _count(client: Any, table: str, start: datetime | None = None, end: datetime | None = None) -> int:
    query = client.table(table).select("id", count="exact", head=True)
    if start is not None:
        query = query.gte("created_at", start.isoformat())
    if end is not None:
        query = query.lt("created_at", end.isoformat())
    result = query.execute()
    if result.count is None:
        raise RuntimeError(f"Exact count unavailable for {table}")
    return int(result.count)


def fetch_summary(now: datetime | None = None) -> dict[str, Any]:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key or create_client is None:
        return {
            "status": "missing-credentials",
            "message": "Supabase URL, service-role key, or supabase-py dependency is unavailable. No live data was queried.",
            "total_posts": None,
            "new_posts": None,
            "new_photos": None,
            "new_videos": None,
            "photo_count": None,
            "video_count": None,
            "new_uploads": None,
            "storage_used_mb": None,
            "warnings": ["Live data unavailable; configure credentials and dependencies."],
        }

    current = now or datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    current = current.astimezone(timezone.utc)
    week_start = current - timedelta(days=7)
    client = create_client(url, key)
    summary: dict[str, Any] = {
        "status": "live",
        "period_start": week_start.isoformat(),
        "period_end": current.isoformat(),
        "warnings": [],
    }

    for field, table in (("total_posts", "posts"), ("photo_count", "photos"), ("video_count", "videos")):
        try:
            summary[field] = _count(client, table)
        except Exception as exc:
            summary[field] = None
            summary["warnings"].append(f"{table} total unavailable: {exc}")

    recent_counts: dict[str, int | None] = {}
    for field, table in (("new_posts", "posts"), ("new_photos", "photos"), ("new_videos", "videos")):
        try:
            recent_counts[field] = _count(client, table, week_start, current)
        except Exception as exc:
            recent_counts[field] = None
            summary["warnings"].append(f"{table} weekly count unavailable: {exc}")
    summary.update(recent_counts)

    if all(value is not None for value in recent_counts.values()):
        summary["new_uploads"] = sum(int(value) for value in recent_counts.values())
    else:
        summary["new_uploads"] = None

    try:
        # Only official school posts are listed; no student-authored content is exported.
        result = (
            client.table("posts")
            .select("title,created_at")
            .eq("is_official", True)
            .order("created_at", desc=True)
            .limit(5)
            .execute()
        )
        summary["top_posts"] = [
            {"title": row.get("title") or "Untitled", "created_at": row.get("created_at")}
            for row in (result.data or [])
        ]
    except Exception as exc:
        summary["top_posts"] = []
        summary["warnings"].append(f"Official post titles unavailable: {exc}")

    # The Supabase API does not provide authoritative account-level R2 usage.
    summary["storage_used_mb"] = None
    summary["note"] = "R2 storage usage is not reported because no authoritative usage metric is configured."
    if summary["warnings"]:
        summary["status"] = "partial"
    return summary


def render_html(summary: dict[str, Any]) -> str:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    def display(value: Any) -> str:
        return "unavailable" if value is None else html.escape(str(value))

    posts_html = "".join(
        "<li>" + html.escape(str(item.get("title") or "Untitled")) +
        " <small>" + html.escape(str(item.get("created_at") or "")) + "</small></li>"
        for item in summary.get("top_posts", [])
    ) or "<li>No official post data available.</li>"
    warnings_html = "".join("<li>" + html.escape(str(item)) + "</li>" for item in summary.get("warnings", []))
    return f"""<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HSHS World Weekly Report</title>
<style>body{{font:16px system-ui,sans-serif;max-width:850px;margin:40px auto;padding:0 18px;color:#172033}}li{{margin:8px 0}}small{{color:#64748b}}.muted{{color:#64748b}}</style></head>
<body>
<h1>HSHS World — Weekly Report</h1>
<p class="muted">Generated {html.escape(now)} · Status: {html.escape(str(summary.get("status","unknown")))}</p>
<p class="muted">Period: {html.escape(str(summary.get("period_start","unavailable")))} to {html.escape(str(summary.get("period_end","unavailable")))}</p>
<h2>Platform totals</h2>
<ul><li>Total posts: {display(summary.get("total_posts"))}</li><li>Total photos: {display(summary.get("photo_count"))}</li><li>Total videos: {display(summary.get("video_count"))}</li></ul>
<h2>Last seven days</h2>
<ul><li>New posts: {display(summary.get("new_posts"))}</li><li>New photos: {display(summary.get("new_photos"))}</li><li>New videos: {display(summary.get("new_videos"))}</li><li>New uploads: {display(summary.get("new_uploads"))}</li></ul>
<h2>Recent official posts</h2><ol>{posts_html}</ol>
<p>{html.escape(str(summary.get("note","")))}</p>
<h2>Data warnings</h2><ul>{warnings_html or "<li>None.</li>"}</ul>
</body></html>"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Create a weekly HSHS admin report from Supabase.")
    parser.add_argument("--output", default="./reports/weekly-report.html", help="Output HTML report path")
    args = parser.parse_args()
    summary = fetch_summary()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(render_html(summary), encoding="utf-8")
    print(json.dumps(summary, indent=2, default=str))
    print(f"Report written to {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
