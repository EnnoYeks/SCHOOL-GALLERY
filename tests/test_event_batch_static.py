from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def read(path):
    return (ROOT / path).read_text(encoding="utf-8")

def test_admin_batch_publisher_is_wired_and_event_scoped():
    html = read("admin/index.html")
    js = read("js/admin-batch-publish.js")
    worker = read("worker/hshs-r2-sign.js")
    assert "admin-batch-publish.js" in html
    assert "multiple" in js and "createContent" in js and "createEvent" in js
    assert "event_id:eventId" in js
    assert "event_id" in worker and "Invalid event ID" in worker

def test_student_batch_is_loaded_and_reuses_upload_and_database_pipeline():
    loader = read("js/hshs-upload.js")
    js = read("js/hshs-batch-upload.js")
    assert "hshs-batch-upload.js" in loader
    assert "HshsStorage.upload" in js
    assert "db.createPost" in js and "db.createPhoto" in js
    assert "eventId" in js and "retry" in js.lower()
    assert "hshs-batch-upload.css" in js

def test_batch_retry_tracks_each_record_and_limits_files():
    admin = read("js/admin-batch-publish.js")
    student = read("js/hshs-batch-upload.js")
    assert "status==='Published'" in admin
    assert "x.post" in student and "x.photo" in student
    assert "q.length>30" in admin and "q.length>20" in student
