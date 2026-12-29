const assert = require("node:assert/strict");
const fs = require("node:fs");

const database = fs.readFileSync("js/db.js", "utf8");
const live = fs.readFileSync("js/hshs-chat-live.js", "utf8");
const page = fs.readFileSync("chat/index.html", "utf8");
const rules = fs.readFileSync("firestore.rules", "utf8");
const config = fs.readFileSync("js/config.js", "utf8");
const indexes = fs.readFileSync("firestore.indexes.json", "utf8");

assert.match(config, /initializeFirestore|\bgetFirestore\b/, "Firebase Firestore must be initialized");
assert.match(page, /hshs-chat-live\.js/, "chat page must load the live adapter");

assert.ok(database.includes('collection(firestore, "publicProfiles")'), "people directory must use the privacy-safe public Firestore profile store");
assert.ok(database.includes('doc(firestore, "userIndex", "username_" + handle)'), "username lookup must use the Firebase username index");
const directoryStart = database.indexOf("async listUsers");
const directoryEnd = database.indexOf("async startDirectChat", directoryStart);
const directory = database.slice(directoryStart, directoryEnd);
assert.ok(!directory.includes('from("public_profiles")'), "chat people lookup must not depend on the legacy Supabase profile view");
assert.ok(!directory.includes('collection(firestore, "users")'), "directory lookups must never read private account documents");
[
  "watchChats(uid, callback)",
  "watchMessages(chatId, callback)",
  "sendMessage(chatId, payload)",
  "updateMessage(chatId, messageId, patch)",
  "upsertChat(chatId, patch)",
  "setPresence(uid, presence)",
  "watchPresence(callback)",
  "startDirectChat(peer)",
  "joinCampusGroup(room)",
  "searchUsers(queryText, limitCount = 20)",
  "listUsers(limitCount = 12)",
  "getUserByUsername(username)"
].forEach(function (method) {
  assert.ok(database.includes(method), "database must implement " + method);
});
assert.match(live, /db\.watchChats/);
assert.match(live, /db\.watchMessages/);
assert.match(live, /db\.sendMessage/);
assert.match(live, /db\.setPresence/);
assert.ok(rules.includes("function isChatMemberById(chatId)"), "Firestore rules must authorize members on nested messages");
assert.ok(rules.includes("'lastSenderId'"), "chat rules must allow last-message sender updates");
assert.ok(rules.includes("request.resource.data.status == 'sent'"), "chat rules must allow the active send contract");
assert.ok(rules.includes("request.resource.data.status == 'read'"), "chat rules must allow read receipts");
assert.ok(rules.includes("request.resource.data.diff(resource.data).affectedKeys().hasOnly(['memberIds', 'updatedAt'])"), "campus room joins must only add membership fields");

assert.ok(!rules.includes("matches("), "Firestore rules must not contain malformed multiline media match patterns");
assert.ok(rules.trimEnd().endsWith("}"), "Firestore rules must end with a valid root block");

console.log("Active Firestore chat contract and rules checks passed.");
