from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def test_admin_ui_requires_worker_verified_admin():
    source = read("js/admin.js")
    assert "OPEN_ACCESS" not in source
    assert "openAccess" not in source
    assert "adminApi.me()" in source
    assert "var me = await g.adminApi.me()" in source
    assert "me && me.admin === true" in source  # deny unless the Worker explicitly confirms admin=true
    assert "Sign in required" in source
    assert "Administrator access required" in source
    assert "Could not verify admin access" in source


def test_admin_browser_has_no_direct_supabase_writes():
    source = read("js/admin.js")
    assert "window.supabase.from(" not in source
    assert "window.db.createPhoto" not in source
    assert "window.db.createVideo" not in source
    assert "window.db.createPost" not in source


def test_admin_worker_uses_verified_firebase_jwks():
    source = read("worker/hshs-r2-sign.js")
    assert "service_accounts/v1/jwk/securetoken@system.gserviceaccount.com" in source
    assert "robot/v1/metadata/x509" not in source
    assert 'header.alg !== "RS256"' in source
    assert "emailVerified: payload.email_verified === true" in source
    assert "ADMIN_EMAILS" in source


def test_worker_partial_updates_are_whitelisted_and_preserve_fields():
    source = read("worker/hshs-r2-sign.js")
    assert "event_id" in source and "const fields = [" in source
    assert "if (Object.prototype.hasOwnProperty.call(body, \"status\"))" in source
    assert 'const allowedStatus = target === "posts" ? ["draft", "published", "hidden"] : ["published", "hidden"]' in source
    assert 'if (target !== "videos") data.updated_at = new Date().toISOString();' in source
    assert 'if (poster_key && target === "videos") data.poster_key = poster_key;' in source
    assert 'if (!data) return reply({ error: "Content not found" }, 404, true);' in source


def test_worker_delete_cleans_media_and_feature_toggle_is_partial():
    source = read("worker/hshs-r2-sign.js")
    assert 'select("*").eq("id", id).single()' in source
    assert "bucket.delete(key)" in source
    assert 'await window.adminApi.updateContent' not in source


def test_migration_locks_events_and_admin_fields_without_dropping_user_policies():
    sql = read("supabase-migration-admin-lockdown.sql")
    assert "revoke insert, update, delete on public.events from anon, authenticated" in sql
    assert "hshs_block_browser_admin_column_changes" in sql
    assert "drop policy" in sql.lower()
    assert "NOT applied to production" in sql


def test_public_worker_upload_routes_require_auth_and_ownership():
    source = read("worker/hshs-r2-sign.js")
    assert 'if (url.pathname === "/list" && request.method === "GET")' in source
    assert 'const verified = await verifyFirebaseToken(request);' in source
    assert 'if (!isAdmin(verified, env)) return reply({ error: "Forbidden" }, 403);' in source
    assert "async function assertCanWrite(bucket, uid, key)" in source
    assert "customMetadata: { uid: verified.uid }" in source
    assert 'const lengthHeader = request.headers.get("content-length");' in source
    assert 'if (lengthHeader && declaredLen === null)' in source
    assert "Access-Control-Allow-Origin: \"*\"" not in source
    assert "env.ALLOWED_ORIGINS" in source


def test_worker_firebase_issued_at_syntax_and_check():
    source = read("worker/hshs-r2-sign.js")
    assert "payload.iat > now)" in source
    assert "ADMIN_UIDS" not in source

def test_lockdown_trigger_null_checks_do_not_block_default_nulls():
    sql = read("supabase-migration-admin-lockdown.sql")
    assert "coalesce(new_values -> 'featured_at', 'null'::jsonb) <> 'null'::jsonb" in sql
    assert "not in ('null'::jsonb, '\"user\"'::jsonb)" in sql


def test_studio_loader_uses_pinned_compose_and_local_dock_fix():
    studio = read("js/hshs-studio.js")
    dock_fix = read("js/hshs-studio-dock-fix.js")
    storage = read("js/storage.js")
    db = read("js/db.js")
    assert '"/js/hshs-studio-core.js?v=261203up1"' in studio
    assert 'var coreLocal = "/js/hshs-studio-core.js?v=261203up1"' in studio
    assert "hshs-studio-dock-fix.js" in studio
    assert "loadCore(coreLocal)" in studio
    assert "coreCdn" not in studio
    assert "cdn.jsdelivr.net" not in studio
    assert "coreRaw" not in studio
    assert "Timed out loading " in studio
    assert "}, 8000);" in studio
    assert "window.__hshsStudioDockFix" in dock_fix
    core = read("js/hshs-studio-core.js")
    assert len(core) > 50000
    assert "enhanceComposeBoards" in dock_fix
    assert "function uploadPoster(file, options)" in storage
    assert 'key = "thumbnails/"' in storage
    assert "payload.alt_text" in db
    assert "payload.event_id" in db
    assert "payload.poster_key" in db
    assert "alert(" not in dock_fix

def test_studio_migrations_add_only_requested_columns():
    sql = read("supabase-migration-studio-fields.sql")
    for table in ("posts", "photos", "videos"):
        assert f"alter table public.{table}" in sql
    assert sql.count("add column if not exists alt_text text") == 3
    assert sql.count("add column if not exists event_id uuid references public.events(id) on delete set null") == 3


def test_content_reports_are_worker_only_and_private():
    sql = read("supabase/migrations/20261226140000_worker_only_content_reports.sql")
    legacy = read("supabase-migration-content-reports.sql")
    assert "create table if not exists public.content_reports" in sql
    assert "unique (item_table, item_id, reporter_id)" in sql
    assert "revoke all on public.content_reports from public, anon, authenticated" in sql
    assert "grant all on public.content_reports to service_role" in sql
    assert "grant insert on public.content_reports to authenticated" not in sql
    assert "DEPRECATED: DO NOT APPLY" in legacy


def test_worker_admin_reports_and_video_schema_safety():
    source = read("worker/hshs-r2-sign.js")
    assert 'url.pathname === "/admin/reports" && request.method === "GET"' in source
    assert 'url.pathname.match(/^\\/admin\\/reports\\/([^/]+)$/)' in source
    assert '["actioned", "dismissed"].includes(body.status)' in source
    assert 'if (target === "videos") { data.video_url = video_url; }' in source
    assert 'data.type = "video"' not in source
    assert 'if (target !== "videos") data.updated_at' in source


def test_public_queries_filter_hidden_media_and_report_api_exists():
    db = read("js/db.js")
    admin = read("js/admin.js")
    api = read("js/admin-api.js")
    assert 'q.or("status.is.null,status.eq.published")' in db
    assert "async createContentReport" in db
    assert "reportsList" in admin
    assert "bindReportsControls" in admin
    assert "async listReports()" in api
    assert "async updateReport(id, status)" in api


def test_home_hero_customization_is_admin_gated_and_public_read_only():
    worker = read("worker/hshs-r2-sign.js")
    admin = read("js/admin.js")
    api = read("js/admin-api.js")
    home = read("js/pages/home.js")
    migration = read("supabase/migrations/202611300001_hshs_home_hero.sql")
    assert 'url.pathname === "/home/hero" && request.method === "GET"' in worker
    assert 'url.pathname === "/admin/home-hero" && request.method === "PUT"' in worker
    assert 'key.startsWith("admin/" + uid + "/")' in worker
    assert 'urlValue !== PUBLIC_MEDIA_BASE + "/" + key' in worker
    assert 'crypto.randomUUID()' in worker and 'const key = "admin/" + uid + "/" + crypto.randomUUID()' in worker
    assert "data-custom-hero-layer" in home
    assert "is-custom-hero" in read("css/hshs-vibe-home.css")
    assert "hshs_home_hero_settings" in worker
    assert "async getHomeHero()" in api and "async saveHomeHero(slides)" in api
    assert "loadHeroSlides()" in admin and "bindHeroSlides()" in admin
    assert "HshsStorage.uploadAdmin(file)" in admin
    assert "heroSlidesList" in admin and "heroSlidesSaveBtn" in admin
    assert "applyCustomHero()" in home and "/home/hero" in home
    assert "revoke all on public.hshs_home_hero_settings from anon, authenticated" in migration
    assert "grant all on public.hshs_home_hero_settings to service_role" in migration
