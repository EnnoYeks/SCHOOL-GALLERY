const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("js/hshs-chat.js", "utf8");
assert.doesNotMatch(source, /PREVIEW_SEED|u-prefect|u-maya|u-brian|u-sports|u-choir/);
assert.doesNotMatch(source, /Joel Wambede|Maya Okello|Brian Kato/);
assert.match(source, /No conversations yet/);
