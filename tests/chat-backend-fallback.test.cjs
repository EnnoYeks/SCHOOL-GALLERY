const assert = require("node:assert/strict");
const fs = require("node:fs");

const db = fs.readFileSync("js/db.js", "utf8");
const live = fs.readFileSync("js/hshs-chat-live.js", "utf8");

assert.match(db, /watchChats\(uid, callback\)/);
assert.match(db, /watchMessages\(chatId, callback\)/);
assert.match(db, /Chat backend is not configured/);
assert.match(live, /Chat is on this device until the chat service is connected/);
