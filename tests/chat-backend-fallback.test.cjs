const assert = require("node:assert/strict");
const fs = require("node:fs");

const chat = fs.readFileSync("js/hshs-chat.js", "utf8");
const liveAdapter = fs.readFileSync("js/hshs-chat-live.js", "utf8");
const config = fs.readFileSync("js/config.js", "utf8");
const rules = fs.readFileSync("firestore.rules", "utf8");

assert.match(config, /initializeFirestore|\bgetFirestore\b/, "Firebase Firestore must be initialized");
assert.match(chat, /collection\(firestore, 'chats', cid, 'messages'\)/, "messages must use the canonical Firestore chat thread");
assert.match(chat, /onSnapshot\(q, function \(snap\)/, "chat thread must subscribe to live message updates");
assert.match(chat, /addDoc\(collection\(firestore, 'chats', cid, 'messages'\), payload\)/, "messages must be persisted to Firestore");
assert.match(chat, /setDoc\(doc\(firestore, 'chats', id\)/, "chat documents must be created or updated before sending");
assert.match(chat, /function probeLive\(\)/, "chat must probe Firestore connectivity");
assert.match(chat, /state\.live = false/, "chat must mark itself offline when Firestore is unavailable");
assert.match(liveAdapter, /Chat is on this device until the chat service is connected/, "secondary adapter must explain its local fallback");
assert.match(liveAdapter, /goLocal\(/, "secondary adapter must fail safely to local mode");


assert.ok(chat.includes("memberIds: [me().id, peer.id]"), "chat documents must include memberIds required by Firestore rules");
assert.ok(rules.includes("lastSenderId"), "chat document rules must permit last sender updates");
assert.ok(rules.includes("request.resource.data.status == 'read'"), "message rules must permit read receipts");
assert.ok(rules.includes("audio/(webm|mp4|ogg)"), "voice notes must accept supported audio data URLs");
assert.ok(chat.includes("blob.size > 500000"), "voice note uploads must stay below a safe Firestore payload size");

console.log("Canonical Firestore chat and offline fallback checks passed.");
