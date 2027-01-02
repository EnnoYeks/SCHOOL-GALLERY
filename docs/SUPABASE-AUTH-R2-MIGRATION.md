# HSHS World: Supabase Auth + direct R2 upload migration

Status: implementation branch opened; audit complete enough to define the safe migration boundary.
Branch: `feat/supabase-auth-r2-direct-upload`
Baseline: `main` at `2027bdec1d43197ff77aad8a6750bc9e20eb9bfb`

## Goals

- Supabase Auth becomes the only application identity provider.
- Supabase owns post creation, authorization, upload state, verification, and publication.
- Cloudflare R2 stores and serves media bytes.
- The browser uploads media directly to R2 using a short-lived presigned PUT URL.
- Preserve the existing HSHS World UI and existing public media URLs.
- Keep the current production upload path available until the replacement is proven.

## Verified repository and project state

- Existing Supabase project: `HSHS Gallery`, ref `hhlogdqpgjiajeufwnop`, status `ACTIVE_HEALTHY`.
- Existing Supabase project has no Edge Functions yet.
- Existing public tables include `posts`, `photos`, `videos`, `users`, `comments`, and `likes`.
- Existing `users` table identifies Firebase accounts through `firebase_uid`; `author_id` and social user identifiers are text fields.
- Current frontend initializes Firebase Auth and Firestore in `js/config.js`.
- `js/hshs-auth-api.js` implements email/password and Google sign-in through Firebase and stores profile data in Firestore.
- `js/db.js` uses Supabase for content reads but still derives author identity from Firebase.
- Current `js/storage.js` calls the Cloudflare Worker `/sign` endpoint and then uploads bytes to a Worker `/put` endpoint. This is a Worker-proxied upload, not a browser-to-R2 presigned PUT.
- Current Worker `worker/hshs-r2-sign.js` verifies Firebase tokens and handles several responsibilities, including signing/upload proxy, media access, and content publishing.
- Existing migration `20261218000000_lock_browser_writes.sql` revokes direct browser writes to publishing tables. The replacement must keep that security boundary.
- Read-only SQL inspection returned zero rows in Supabase `auth.users`, `public.users`, `posts`, `photos`, `videos`, `comments`, and `likes` at audit time. This does not prove Firebase Auth or Firestore is empty; those sources must be inspected before any account or profile migration.

## Target request flow

1. Browser signs in through Supabase Auth.
2. Browser calls one authenticated Supabase Edge Function with post metadata and file metadata.
3. Function validates the JWT, checks the authoritative role/profile record, validates media type and size, creates a pending post/upload record, and generates a unique R2 object key.
4. Function returns a short-lived S3-compatible presigned PUT URL and the object key.
5. Browser PUTs the file directly to R2. R2 CORS permits only the actual production and preview origins needed by the site.
6. Browser calls the same Edge Function to complete the upload.
7. Function verifies the object with R2 HeadObject (including expected size and content type), then atomically marks the post/media record ready for publication.
8. Existing public R2 domain continues serving media.

The browser must never receive R2 access keys, a Supabase service-role key, or permission to choose arbitrary object keys.

## Implementation sequence

### Phase A: identity inventory and migration safety
- Inventory every Firebase Auth, Firestore profile, Firebase UID, and token-verification dependency across the repository and API/Worker code.
- Inventory current Firebase users and Firestore profile records using authorized Firebase project access.
- Define a stable mapping from legacy Firebase UID to the new Supabase Auth UUID.
- Preserve Google sign-in and email/password account recovery. Do not assume Firebase password hashes can be imported without verifying the supported migration method.
- Migrate profile and role records before switching login.
- Keep a rollback window; do not delete Firebase configuration or users during the first release.

### Phase B: Supabase Auth
- Add Supabase Auth client initialization and a single auth API matching the existing UI contract.
- Move profile reads/writes to Supabase tables with RLS.
- Move authorization roles to a server-managed role source. Never trust user-editable metadata for staff authorization.
- Update protected routes, upload guards, comments, likes, follows, chat and admin APIs to use Supabase user IDs/tokens.
- Add password recovery and Google OAuth callback handling.
- Test existing account recovery and account linking before retiring Firebase.

### Phase C: direct R2 upload
- Add a single Edge Function (e.g. `media-upload`) with prepare/complete actions.
- Use R2 S3-compatible API signing inside the Edge Function; store credentials only as Edge Function secrets.
- Use a database-backed upload record to bind user, post, object key, expected content type/size, expiry and state.
- Presign only a generated key in the configured bucket; enforce allowlisted MIME types and size limits server-side.
- Upload from browser directly to R2 with progress reporting.
- Verify the object server-side before marking content published.
- Keep retries idempotent and make failed/pending uploads recoverable.
- Configure exact-origin R2 CORS for direct browser PUT requests.

### Phase D: retire old path
- Update all upload surfaces (main upload studio, admin media, profile avatar/cover, hero media, video posters/variants, and any background media jobs) to the new API where appropriate.
- Keep read-only legacy Worker routes that are still needed for media delivery/listing until replacement is verified.
- Remove Firebase token verification and the old Worker upload proxy only after every caller has moved and production checks pass.
- Remove Firebase Auth dependencies only after account migration and a rollback period.

## Required secrets and configuration (never commit values)

Supabase Edge Function secrets:
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`
- `R2_S3_ENDPOINT`
- `R2_PUBLIC_BASE_URL`
- `ALLOWED_ORIGINS`

Frontend:
- Supabase project URL and publishable key only.

## Acceptance tests

- Existing users can sign in or complete a safe account migration.
- Google and email/password login, logout, refresh persistence, and password recovery work.
- Unauthenticated and unauthorized callers cannot create uploads or publish content.
- The function refuses unsupported MIME types, oversized files, arbitrary keys, expired sessions, and mismatched owner IDs.
- Browser PUT goes directly to the R2 S3 endpoint, not through the Worker or Supabase.
- R2 object existence, content type and size are checked before publication.
- Failed uploads remain unpublished and can be retried safely.
- No service-role or R2 secret is present in browser assets, Git history, or logs.
- Existing media URLs continue to load.
- Existing gallery, comments, likes, profiles, chat and admin workflows still work.
- Mobile upload works on the deployed preview.
- No visual redesign is included.

## Explicit non-goals

- No redesign of the Midnight Galaxy interface.
- No bucket recreation or bulk media migration.
- No deletion of Firebase users, Firestore data, the existing Worker, or old R2 objects during rollout.
- No production database migration or Edge Function deployment until the source changes and required secrets have been reviewed and tested.
