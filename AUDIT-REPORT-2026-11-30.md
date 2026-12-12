# HSHS World engineering audit — 30 November 2026

## Scope and limits

- Repository: `EnnoYeks/SCHOOL-GALLERY`
- Audited ref: `main` at `1da8d3f25ab31ed23fa75d4685d5a8cef34c94af`
- Repository tree: 367 tracked files (173 JavaScript, 81 CSS, 46 HTML, 14 SQL, 16 Python, plus configuration, tests and documentation).
- Reviewed high-risk application paths: browser bootstrap/navigation, auth/profile, database access, media upload/storage, admin APIs, Worker source, SQL migrations, and current Supabase schema/policies.
- This is an evidence-based first audit pass, not a claim that every line or every live runtime path has been exhaustively tested. Vercel project/deployment reads and deployed Cloudflare Worker reads were unavailable through the connected integrations.

## Fixes in this draft PR

1. `js/navigation.js`: removed the page-load routine that unregistered all service workers and deleted all Cache Storage entries. Boot recovery now only handles the page lifecycle.
2. `api/admin/spotlight.js`: anniversary dates must now be real calendar dates, not merely strings matching `YYYY-MM-DD`.
3. `js/hshs-profile-cloud.js`: profile photo and cover uploads now require Cloudflare R2. The fallback that saved base64/data URLs into profile metadata has been removed, and the profile uploader lazy-loads the R2 helper when needed.
4. `js/hshs-upload.js`: the upload studio now loads and verifies `js/storage.js` before loading the camera studio. Previously the page loader did not guarantee that `window.HshsStorage` existed, although the studio requires it to publish.
5. `worker/hshs-r2-sign.js`: fixed the custom Supabase REST builder so chained filters are preserved, and added the missing `.limit()` and `.maybeSingle()` behavior. Before this, admin post edits/deletes could lose the ID filter, and report endpoints called unsupported builder methods.
6. Media creation now requires a non-anonymous Firebase user, uses that user's UID as `author_id`, ignores client-supplied author IDs/names, and sends inserts through the Firebase-authenticated Supabase client. This aligns the client with the existing `hshs_firebase_uid()` database helper; the permissive live RLS policies still need a separate migration.
7. New media rows now store `class_tag: null` instead of silently receiving a default `Campus` tag.
7. Removed hard-coded preview contacts/messages from the legacy chat module. The active chat module is separate and is handled below.
9. The active chat module previously stayed on “Connecting…” because the Supabase database layer's chat watchers were no-op stubs. The audit branch now reports the unavailable backend and moves cleanly to local mode instead of hanging; this does not yet make chat live.
10. Added Node regression tests for date validation, R2-only profile media, upload-studio storage loading, Worker query filters, media-tag defaults and chat fallback; added syntax checks for affected files.

## Confirmed live Supabase findings

RLS is enabled on the inspected tables, but several policies still permit unrestricted browser writes:

| Table | Live policy | Risk |
|---|---|---|
| `users` | `App manage users`, command `ALL`, role `public`, `USING true`; also public read | Anyone with Data API access can potentially alter or delete profile rows. The table contains an `email` column. |
| `likes` | `App insert likes`, role `public`, `WITH CHECK true`; public read | Unauthenticated inserts are permitted by policy. No delete policy was present, so unlike operations can fail. |
| `comments` | `App insert comments`, role `public`, `WITH CHECK true`; public read | The older unrestricted insert policy remains live. |
| `posts`, `photos`, `videos` | `hshs_public_insert_*`, roles `anon, authenticated`, `WITH CHECK true` | Anonymous clients can insert arbitrary content rows unless another database constraint/trigger blocks them. |

The inspected tables currently returned zero rows for `users`, `likes`, `posts`, `photos`, and `videos`. Therefore this audit confirms unsafe policies, not that existing student email data has already been exposed.

The live `likes` table also has a unique index on `(item_id, user_id)` that omits `type`; the key should be reviewed before enabling likes across multiple content collections.

## Live schema and migration drift

The live Supabase migration history does not include several migrations currently referenced by application code:

- `supabase/migrations/202611300001_hshs_home_hero.sql` is in GitHub, but `hshs_home_hero_settings` was absent from the live schema. The Worker home-hero endpoints depend on it.
- `supabase-migration-content-reports.sql` exists in the repository, but `content_reports` was absent from the live schema. The report submission/admin flow depends on it.
- `supabase-migration-buzz-social.sql` exists in the repository, but `video_follows` was absent from the live schema. Video follow actions depend on it.
- `supabase/migrations/20261210010000_unified_comments_security.sql` exists in GitHub, but is absent from the live migration history. The browser code intentionally fails closed when its `hshs_comment_counts` RPC is unavailable, so comments may remain unavailable until this migration is reviewed and applied.
- The Hall of Fame/nomination migration is present in the live migration history.

Do not apply all SQL blindly. Review dependencies and RLS together, then apply through a controlled migration process and verify each table, policy and API flow.

## Confirmed application integration gaps

- Account/profile lookup and persistence in `js/hshs-auth-api.js` use Firestore (`users` and `userIndex`), and chat in `js/hshs-chat.js` uses Firestore collections. This matches the current `BACKEND.md`, which explicitly documents Firestore as the metadata store. It is therefore not automatically classified as a defect. It does conflict with an earlier no-Firestore project constraint, so the architecture source of truth needs to be confirmed before migrating or removing anything.
- The current chat UI calls `db.watchChats`, `db.watchMessages`, `db.sendMessage`, `db.startDirectChat`, `db.joinCampusGroup` and user-directory methods. Several are absent or stubbed in `js/db.js`; the active chat therefore cannot be live until the Supabase chat schema and methods are implemented. The legacy `js/hshs-chat.js` had hard-coded preview contacts/messages; those have been removed in this branch.
- The admin Worker used a custom Supabase REST query builder that only stored one equality filter and did not implement `.limit()` or `.maybeSingle()`. The audit branch fixes this; regression tests now check that admin routes preserve every filter.
- `js/hshs-people.js` expects `db.listUsers()` and `db.searchUsers()`, but the current `js/db.js` Database class does not implement those methods. Its fallback reads the local HshsStore, which is not the Supabase user directory.
- Generic social-action handlers call `HshsStore.toggleLike/toggleSave`, but the current `js/hshs-store.js` does not define those methods. The legacy `js/reactions.js` instead expects `db.hasLiked/addLike/removeLike`, which are also absent from the current `js/db.js`. Video-specific Supabase likes exist, but this does not provide a complete generic like/save implementation.

These are architectural/data-flow issues. They should be fixed by wiring the UI to verified Firebase identities and Supabase-backed user/social tables, not by adding local-only mock behavior.

## Verification observed

- Latest main-branch Python Tools CI: 34 tests passed.
- Main-branch site check: 0 findings across the five-page check; the workflow currently uses `|| true`, so findings would not fail that job.
- Main-branch Media Manager Verification and Pages build completed successfully.
- Audit branch Media Manager Verification passed after the changes in this PR, including the new regression tests.

## Not verified

- Live Vercel project/deployment/build-log access was unavailable in the connector.
- Deployed Cloudflare Worker scripts/settings/logs were unavailable because the connector rejected the required request scope.
- Browser-level authenticated upload, chat, likes, saves, admin edits and mobile visual regression were not exercised end-to-end.
- No production database migration or infrastructure change was made.

## Recommended next sequence

1. Create a controlled Supabase development branch (requires cost approval if Supabase requests it).
2. Reconcile and apply the missing schema migrations in that branch.
3. Replace public write policies with Firebase-UID-owned RLS policies and align the browser clients to send the Firebase JWT.
4. Resolve the Firestore-versus-Supabase metadata decision. If Firestore remains the intended metadata store, audit and tighten its deployed security rules; if Supabase is intended to replace it, migrate account/chat data and verify parity before removing Firestore.
5. Obtain read access to the deployed Cloudflare Worker and Vercel project, then run end-to-end preview tests before merging.
