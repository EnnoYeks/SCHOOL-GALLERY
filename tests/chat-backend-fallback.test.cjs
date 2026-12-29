const assert = require("node:assert/strict");
const fs = require("node:fs");

const db = fs.readFileSync("js/db.js", "utf8");
const live = fs.readFileSync("js/hshs-chat-live.js", "utf8");
const firestoreRules = fs.readFileSync("firestore.rules", "utf8");

assert.match(db, /import \{ supabase, supabaseSocial, auth, firestore \} from "\.\/config\.js";/);
assert.match(db, /from "https:\/\/www\.gstatic\.com\/firebasejs\/12\.15\.0\/firebase-firestore\.js"/);
assert.match(db, /requireChatUser\(\)/);
assert.match(db, /watchChats\(uid, callback\)/);
assert.match(db, /watchMessages\(chatId, callback\)/);
assert.match(db, /async sendMessage\(chatId, payload\)/);
assert.match(db, /async startDirectChat\(peer\)/);
assert.match(db, /async joinCampusGroup\(room\)/);
assert.match(db, /watchPresence\(callback\)/);
assert.match(db, /Chat service is not configured/);
assert.match(live, /Chat is on this device until the chat service is connected/);
const messageRules = firestoreRules.slice(
  firestoreRules.indexOf("match /messages/{msgId}"),
  firestoreRules.indexOf("match /follows/{id}")
);
assert.match(messageRules, /request\.auth\.uid in get\([\s\S]*?memberIds/);
assert.match(messageRules, /reacts\.diff\(resource\.data\.get\('reacts', \{\}\)\)/);
assert.match(messageRules, /hasOnly\(\[request\.auth\.uid\]\)/);
