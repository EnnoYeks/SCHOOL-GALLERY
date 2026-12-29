from pathlib import Path


def test_trending_job_paginates_past_supabase_row_limits():
    source = Path("tools/python/trending_job.py").read_text(encoding="utf-8")

    assert "PAGE_SIZE = 1000" in source
    assert ".range(offset, offset + PAGE_SIZE - 1)" in source
    assert "while True:" in source
    assert "offset += len(rows)" in source
    assert ".limit(5000)" not in source
