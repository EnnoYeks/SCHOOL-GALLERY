from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_navigation_recovery_does_not_purge_browser_caches_or_service_workers():
    source = (ROOT / "js/navigation.js").read_text(encoding="utf-8")
    assert "window.addEventListener('pageshow'" in source
    assert "getRegistrations()" not in source
    assert "caches.keys()" not in source
    assert "caches.delete(" not in source
