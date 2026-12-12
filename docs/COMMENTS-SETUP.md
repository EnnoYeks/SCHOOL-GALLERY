# Unified comments setup

## Database shape

The existing `public.comments` table is reused. It already has `post_id` (UUID), `collection`, `text`, `author`, `author_id`, and `created_at`. No comments table is created and existing rows are preserved.

Supported collection values are `posts`, `photos`, and `videos`.

## Security migration

Apply `supabase/migrations/20261210000000_security_hardening_rls_and_public_profiles.sql` first, then `supabase/migrations/20261210010000_unified_comments_security.sql`, to a **staging database first**. The PR leaves both migrations unapplied in production.

The migration:
- Replaces the existing unrestricted public insert policy.
- Requires the verified Firebase UID returned by `public.hshs_firebase_uid()`.
- Derives `author_id`, `author`, and `created_at` in a database trigger.
- Rejects empty or over-240-character comments.
- Rejects comments on missing or unpublished posts, photos, and videos.
- Preserves public comment reads.
- Restricts deletion to the comment owner.
- Adds the `hshs_comment_counts` aggregate RPC.

The existing Firebase Third-Party Auth integration must be enabled in Supabase for project `school-gallery-62032`. The comment policy validates the Firebase issuer, audience and subject directly, so it works whether Supabase maps a valid Firebase token to `anon` or `authenticated`. Never add identity claims from browser code.

## Fail-closed preview behavior

The browser checks that `hshs_comment_counts` exists before attempting an insert. Until the secure migration is installed in the preview/staging database, comment submission returns a setup message and does not write to the older live database policy.

Public comment reading remains available. Count refresh may report that the migration is not installed yet.

## Staging verification

After applying the migration to staging, verify:

1. Signed-out visitors can read public comments but cannot post.
2. A signed-in Firebase user can post to each of `posts`, `photos`, and `videos`.
3. A client-supplied `author_id` and `author` are overwritten by the database trigger.
4. Empty comments and comments longer than 240 characters are rejected.
5. Comments for missing or unpublished content are rejected.
6. A second Firebase user cannot delete the first user's comment.
7. The comment owner can delete their own comment.
8. Counts match the database after posting, deletion, reload, and opening the same item from another page.

Do not use production test comments. The PR intentionally does not apply the migration or change production data.
