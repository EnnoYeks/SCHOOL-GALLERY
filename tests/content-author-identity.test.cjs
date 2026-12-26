const assert = require("node:assert/strict");
const fs = require("node:fs");

const database = fs.readFileSync("js/db.js", "utf8");
const worker = fs.readFileSync("worker/hshs-r2-sign.js", "utf8");

assert.match(database, /const user = auth\?\.currentUser;/);
assert.match(database, /!user \|\| user\.isAnonymous/);
assert.match(database, /return \{ authorId: user\.uid, author: name \};/);
assert.match(database, /async insertContent\(target, payload\)/);
assert.match(database, /fetch\(base \+ "\/content"/);
assert.doesNotMatch(database, /supabaseSocial\.from\("(posts|photos|videos)"\)\.insert/);
assert.match(worker, /author_id: uid/);
assert.match(worker, /studentContentPayload\(body, target, verified\.uid, displayName\)/);
assert.match(worker, /if \(!verified\.ok\)[\s\S]*emailVerified/);

console.log("Worker-owned content author identity checks passed.");
