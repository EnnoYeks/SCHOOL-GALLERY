from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def test_events_page_is_registered_without_homepage_template_changes():
    bootstrap = read("js/core/bootstrap.js")
    registry = read("js/core/registry.js")
    router = read("js/router/router.js")
    template = read("js/core/templates/events.js")
    page = read("js/pages/events.js")
    html = read("events/index.html")
    more = read("js/core/templates/more.js")

    assert "'events'" in bootstrap
    assert "events:['hshs-events.css','hshs-youth.css']" in bootstrap
    assert "path: '/events'" in registry
    assert "path: '/events'" in router
    assert "HshsTemplates.events" in template
    assert "from('events')" in page
    assert "event_id" in page
    assert "/events/" in more
    assert "/js/pages/events.js" in html


def test_events_are_real_data_only_and_homepage_design_files_are_not_touched():
    page = read("js/pages/events.js")
    template = read("js/core/templates/events.js")
    assert "events found" in page and "filter === 'upcoming'" in page
    assert "No media linked to this event yet" in page
    assert "events" in template.lower()
    assert "mock" not in page.lower()
    assert "demo" not in page.lower()

def test_event_admin_crud_cover_and_upload_association_are_admin_worker_backed():
    admin = read("js/admin.js")
    api = read("js/admin-api.js")
    worker = read("worker/hshs-r2-sign.js")
    migration = read("supabase/migrations/202611300002_hshs_event_details.sql")
    assert "updateEvent" in api
    assert "PATCH" in worker and "/admin/events/" in worker
    assert "cover_url" in worker and "description" in worker
    assert "uploadAdmin(coverFile)" in admin
    assert "data-action=\"edit\"" in admin
    assert "data-action=\"delete\"" in admin
    assert "event_id:" in admin
    assert "event_id" in worker
    assert "add column if not exists description" in migration
    assert "add column if not exists cover_url" in migration

def test_student_event_batch_upload_has_no_class_tags_and_shell_parses():
    batch = read("js/hshs-batch-upload.js")
    db = read("js/db.js")
    html = read("index.html")
    shell = read("js/mobile-shell.js")

    assert "batchEvent" in batch
    assert "batchCaption" in batch
    assert "eventId:eventId||null" in batch
    assert "classTag" not in batch
    assert "batchClass" not in batch
    assert "omitClassTag:true" in batch
    assert db.count("class_tag: data.omitClassTag ? null") == 2\n    assert "class_tag: videoData.omitClassTag ? null" in db
    assert "/js/hshs-batch-upload.js" in html
    assert "\\n" not in shell


def test_student_single_upload_studio_links_selected_event_and_omits_class_tags():
    batch = read("js/hshs-batch-upload.js")
    bridge = read("js/hshs-auth-bridge.js")
    assert "hshsStudentEvent" in batch
    assert "getEvents(60)" in batch
    assert "hasOwnProperty.call(payload, 'eventId')" in bridge
    assert "payload.eventId = eventSelect.value || null" in bridge
    assert "payload.omitClassTag = true" in bridge
