from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def section(source, start, end):
    left = source.index(start)
    right = source.index(end, left)
    return source[left:right]


def test_comments_migration_replaces_public_insert_with_firebase_owner_policy():
    sql = read("supabase/migrations/20261210010000_unified_comments_security.sql")
    assert 'drop policy if exists "App insert comments"' in sql
    assert 'create policy "Firebase users insert own comments"' in sql
    assert "on public.comments for insert to authenticated" in sql
    assert "author_id = public.hshs_firebase_uid()" in sql
    assert "collection in ('posts', 'photos', 'videos')" in sql
    assert "char_length(btrim(text)) between 1 and 240" in sql
    assert "with check (true)" not in sql.lower()


def test_comment_trigger_overwrites_client_identity_and_validates_published_parent():
    sql = read("supabase/migrations/20261210010000_unified_comments_security.sql")
    assert "new.author_id := verified_uid;" in sql
    assert "new.author := coalesce(" in sql
    assert "new.created_at := now();" in sql
    assert "new.text := btrim(coalesce(new.text, ''));" in sql
    assert "char_length(new.text) > 240" in sql
    for table in ("public.posts", "public.photos", "public.videos"):
        assert f"from {table}" in sql
    assert "coalesce(status, 'published') = 'published'" in sql


def test_comment_deletion_is_owner_only_and_public_reads_are_preserved():
    sql = read("supabase/migrations/20261210010000_unified_comments_security.sql")
    assert 'create policy "Firebase users delete own comments"' in sql
    delete_policy = section(sql, 'create policy "Firebase users delete own comments"', "grant")
    assert "author_id = public.hshs_firebase_uid()" in delete_policy
    assert 'create policy "Public read comments"' in sql
    assert "using (true)" in sql
    assert "grant select on table public.comments to anon, authenticated" in sql
    assert "grant insert, delete on table public.comments to authenticated" in sql
    assert "revoke all on table public.comments from public, anon, authenticated" in sql


def test_comment_counts_are_database_aggregated_and_collection_scoped():
    sql = read("supabase/migrations/20261210010000_unified_comments_security.sql")
    assert "create or replace function public.hshs_comment_counts(" in sql
    assert "security invoker" in sql
    assert "where c.collection = p_collection" in sql
    assert "c.post_id = any(coalesce(p_post_ids, '{}'::uuid[]))" in sql
    assert "grant execute on function public.hshs_comment_counts(text, uuid[]) to anon, authenticated" in sql


def test_database_uses_one_generic_comments_api_and_fails_closed_before_migration():
    db = read("js/db.js")
    add = section(db, "    async addComment(collection, itemId, commentText) {", "    async deleteComment(")
    assert "getCommentCounts(collection, itemIds" in db
    assert "async getComments(collection, itemId)" in db
    assert "async addComment(collection, itemId, commentText)" in db
    assert "async deleteComment(collection, commentId)" in db
    assert "readiness.error" in add
    assert "Secure comments setup is not installed yet" in add
    assert "text.length > 240" in add
    assert "supabaseSocial.from(\"comments\").insert({" in add
    assert "author_id:" not in add
    assert "author:" not in add
    assert 'return this.getComments("videos", videoId)' in db
    assert 'return this.addComment("videos", videoId, commentText)' in db


def test_shared_sheet_uses_supabase_and_preserves_failed_drafts():
    ui = read("js/hshs-comments.js")
    assert "getComments(table, id)" in ui
    assert "addComment(table, id, draft)" in ui
    assert "deleteComment(table, comment.id)" in ui
    assert "getCommentCounts(collection, ids)" in ui
    assert "if (busy || !currentUid) return;" in ui
    assert ui.index("await database.addComment(table, id, draft)") < ui.index("input.value = '';")
    assert "Your draft is still here." in ui
    assert "loadCount()" not in ui
    assert "localStorage" not in ui
    assert "HshsStore" not in ui


def test_legacy_social_actions_no_longer_use_local_comment_store():
    source = read("js/hshs-social-actions.js")
    assert "comments.open(target.collection, target.id, card)" in source
    assert "s.addComment" not in source
    assert "hshs-comments-panel" not in source
    assert "window.HshsComments.refresh(document)" in source
    assert "scope.matches(selector)) cards.push(scope)" in source
    assert "if (cardsChanged) refreshCommentCounts();" in source
    helper = read("js/hshs-comments.js")
    assert "if (node.textContent !== value) node.textContent = value;" in helper


def test_vibe_feed_uses_shared_sheet_and_has_no_second_comment_drawer():
    source = read("js/pages/buzz.js")
    template = read("js/core/templates/buzz.js")
    assert "comments.open('videos', videoId, card)" in source
    assert "buzzCommentForm" not in source
    assert 'id="buzzComments"' not in template


def test_real_photo_and_video_ids_are_used_for_comment_targets():
    photos = read("js/photos.js")
    videos = read("js/videos.js")
    assert 'setAttribute(\'data-photo-id\', String(photo.id' in photos
    assert videos.count('data-video-id="${this.attr(v.id || "")}"') == 2
    assert 'data-comment-collection="videos"' in videos
    assert 'data-count="comments"' in photos
    assert 'data-count="comments"' in videos


def test_navigation_loads_shared_comments_and_styles_on_supported_routes():
    navigation = read("js/navigation.js")
    assert "hshs-comments.js" in navigation
    assert "hshs-engage.css" in navigation
    assert "261203ui2" in navigation
