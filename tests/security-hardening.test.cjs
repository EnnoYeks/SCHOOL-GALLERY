const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");

const worker = fs.readFileSync("worker/hshs-r2-sign.js", "utf8");
const db = fs.readFileSync("js/db.js", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261210000000_security_hardening_rls_and_public_profiles.sql", "utf8");
const commentsMigration = fs.readFileSync("supabase/migrations/20261210010000_unified_comments_security.sql", "utf8");
const firestoreRules = fs.readFileSync("firestore.rules", "utf8");
const socialActions = fs.readFileSync("js/hshs-social-actions.js", "utf8");
const account = fs.readFileSync("js/hshs-account.js", "utf8");
const savedPage = fs.readFileSync("js/pages/saved.js", "utf8");
const profilePage = fs.readFileSync("js/pages/profile.js", "utf8");
const people = fs.readFileSync("js/hshs-people.js", "utf8");

test("student publishing is authenticated and server-owned", () => {
  assert.match(worker, /url\.pathname === "\/content" && request\.method === "POST"/);
  assert.match(worker, /const verified = await verifyFirebaseToken\(request\)/);
  assert.match(worker, /verified\.emailVerified !== true/);
  assert.match(worker, /author_id: uid/);
  assert.match(worker, /row\.author_role = "user"/);
  assert.match(worker, /row\.is_official = false/);
  assert.match(worker, /featured: false/);
  assert.match(worker, /object\.customMetadata\.uid !== verified\.uid/);
  assert.match(worker, /validation\.data\.processed_key/);
  assert.match(worker, /variant\.customMetadata\.uid !== verified\.uid/);
});

test("private media is served only to its owner or when published", () => {
  assert.match(worker, /url\.pathname === "\/media" && request\.method === "GET"/);
  assert.match(worker, /key\.includes\("\.\."\)/);
  assert.match(worker, /head\.customMetadata\.uid === verified\.uid/);
  assert.match(worker, /if \(!published && !owner\)/);
  assert.match(worker, /Cache-Control/);
  assert.match(worker, /Content-Range/);
  assert.match(worker, /field === "processed_key"/);
});

test("browser publishing no longer inserts directly into Supabase", () => {
  assert.match(db, /async insertContent\(target, payload\)/);
  assert.match(db, /fetch\(base \+ "\/content"/);
  assert.doesNotMatch(db, /supabaseSocial\.from\("(posts|photos|videos)"\)\.insert/);
});

test("search binds user text through ilike instead of interpolating into or filters", () => {
  assert.match(db, /\.ilike\(column, pattern\)/);
  assert.match(db, /orderBy\("fullName"\)/);
  assert.match(db, /orderBy\("username"\)/);
  assert.match(db, /startAt\(lower\)/);
  assert.match(db, /endAt\(lower \+ "\\uf8ff"\)/);
  assert.match(db, /doc\(firestore, "userIndex", "username_" \+ handle\)/);
  assert.doesNotMatch(db, /\.or\(\x60title\.ilike\.\$\{pattern\}/);
});

test("likes, saves and follows use authenticated Firebase identity", () => {
  assert.match(db, /async hasLiked\(itemId, itemType = "post"\)/);
  assert.match(db, /async toggleLike\(itemId, itemType = "post"\)/);
  assert.match(db, /async toggleSave\(itemId\)/);
  assert.match(db, /async listSaved\(\)/);
  assert.match(db, /async listLikes\(\)/);
  assert.match(db, /async toggleFollow\(targetId\)/);
  assert.match(db, /async followCounts\(uid\)/);
  assert.match(db, /async mediaByAuthor\(uid, limitCount = 60\)/);
  assert.match(db, /async getMediaByIds\(itemIds\)/);
  assert.match(account, /window\.db\.listSaved/);
  assert.match(account, /window\.db\.listLikes/);
  assert.match(savedPage, /realSaved\(\).*g\.db\.listSaved/);
  assert.match(savedPage, /realLikes\(\).*g\.db\.listLikes/);
  assert.match(profilePage, /g\.db\.listSaved/);
  assert.match(profilePage, /g\.db\.listLikes/);
  assert.doesNotMatch(people, /setLocalFollow\(uid/);
  assert.ok(socialActions.includes("data-video-id"), "video cards must preserve their canonical content IDs");
  assert.ok(socialActions.includes("data-photo-id"), "photo cards must preserve their canonical content IDs");
  assert.match(socialActions, /0-9a-f\]\{8\}/i);
  assert.ok(socialActions.includes("data-report-table"), "report actions must identify the correct content table");
  assert.doesNotMatch(socialActions, /legacy-post-|legacy-video-/, "social actions must not invent IDs for non-canonical cards");
  assert.match(firestoreRules, /match \/saves\/\{id\}/);
  assert.match(firestoreRules, /request\.resource\.data\.userId == request\.auth\.uid/);
  assert.match(firestoreRules, /request\.resource\.data\.type in \['post', 'photo', 'video'\]/);
  assert.match(firestoreRules, /allow delete: if signedIn\(\) && resource\.data\.userId == request\.auth\.uid/);
  assert.ok(firestoreRules.trimEnd().endsWith("}"));
});

test("RLS migration protects profiles and removes browser writes", () => {
  assert.match(migration, /security_invoker = true/);
  assert.match(migration, /drop policy if exists "App manage users"/);
  assert.match(migration, /drop policy if exists "Public read users"/);
  assert.match(migration, /drop policy if exists "App insert comments"/);
  assert.match(migration, /drop policy if exists "App insert likes"/);
  assert.match(migration, /revoke all privileges on public\.likes from public, anon, authenticated/);
  assert.match(migration, /auth\.jwt\(\) ->> 'iss'/);
  assert.match(migration, /auth\.jwt\(\) ->> 'aud'/);
  assert.match(migration, /grant update \(username, full_name, photo_url, bio, class_year, house\) on public\.users to anon, authenticated/);
  assert.match(migration, /revoke all privileges on public\.posts, public\.photos, public\.videos, public\.events from public, anon, authenticated/);
  assert.match(migration, /current_setting\('request\.jwt\.claim\.sub', true\)/);
  assert.doesNotMatch(migration, /security definer/i);
});

test("comments use the Firebase issuer, audience and subject rather than trusting browser identity", () => {
  assert.match(commentsMigration, /auth\.jwt\(\) ->> 'iss'/);
  assert.match(commentsMigration, /auth\.jwt\(\) ->> 'aud'/);
  assert.match(commentsMigration, /auth\.jwt\(\) ->> 'sub'/);
  assert.match(commentsMigration, /Firebase users insert own comments anon/);
  assert.match(commentsMigration, /new\.author_id := verified_uid/);
  assert.doesNotMatch(commentsMigration, /auth\.jwt\(\) ->> 'role'/);
});
