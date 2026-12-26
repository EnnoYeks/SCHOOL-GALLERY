from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_student_reports_use_verified_worker_endpoint():
    worker = (ROOT / "worker" / "hshs-r2-sign.js").read_text()
    database = (ROOT / "js" / "db.js").read_text()
    ui = (ROOT / "js" / "hshs-report-actions.js").read_text()
    migration = (ROOT / "supabase" / "migrations" / "20261226140000_worker_only_content_reports.sql").read_text()

    assert 'url.pathname === "/reports" && request.method === "POST"' in worker
    assert "verifyFirebaseToken(request)" in worker
    assert "verified.emailVerified !== true" in worker
    assert "rawBody.length > 8192" in worker
    assert "Array.isArray(body)" in worker
    assert 'reporter_id: verified.uid' in worker
    assert "You cannot report your own content." in worker
    assert 'result.code === "23505"' in worker
    assert "async createContentReport(table, itemId, reason, note)" in database
    assert 'fetch(base + "/reports"' in database
    assert "global.db.createContentReport" in ui
    assert "revoke all on public.content_reports from public, anon, authenticated" in migration
    assert "grant all on public.content_reports to service_role" in migration


def test_student_reports_validate_reason_and_note_length():
    worker = (ROOT / "worker" / "hshs-r2-sign.js").read_text()
    assert '["inappropriate", "bullying", "private_info", "spam", "other"]' in worker
    assert "note.length > 300" in worker
    assert "content_reports_one_per_reporter" in (
        ROOT / "supabase" / "migrations" / "20261226140000_worker_only_content_reports.sql"
    ).read_text()
