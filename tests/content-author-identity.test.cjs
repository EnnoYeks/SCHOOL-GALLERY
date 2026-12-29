const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("js/db.js", "utf8");
const worker = fs.readFileSync("worker/hshs-r2-sign.js", "utf8");
assert.match(source, /const user = auth\?\.currentUser;/);
assert.match(source, /!user \|\| user\.isAnonymous/);
assert.match(source, /return \{ authorId: user\.uid, author: name \};/);
assert.doesNotMatch(source, /author_id:\s*meta\.authorId/);
assert.match(source, /fetch\(base \+ "\/content"/);
assert.match(source, /body: JSON\.stringify\(\{ \.\.\.payload, target \}\)/);
assert.doesNotMatch(source, /supabaseSocial\.from\("(posts|photos|videos)"\)\.insert/);
assert.match(worker, /if \(url\.pathname === "\/content" && request\.method === "POST"\)/);
assert.match(worker, /author_id: uid/);
