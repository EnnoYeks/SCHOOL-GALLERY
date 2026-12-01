const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("js/db.js", "utf8");
assert.match(source, /const user = auth\?\.currentUser;/);
assert.match(source, /!user \|\| user\.isAnonymous/);
assert.match(source, /return \{ authorId: user\.uid, author: name \};/);
assert.doesNotMatch(source, /author_id: data\.authorId/);
assert.doesNotMatch(source, /author_id: videoData\.authorId/);
assert.equal((source.match(/supabaseSocial\.from\("(posts|photos|videos)"\)\.insert\(payload\)/g) || []).length, 3);
