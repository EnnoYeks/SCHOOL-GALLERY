const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("js/hshs-profile-cloud.js", "utf8");
assert.match(source, /storage\.upload\(file/);
assert.match(source, /function ensureStorage\(\)/);
assert.match(source, /Could not load R2 storage helper/);
assert.doesNotMatch(source, /fileToDataUrl|toDataURL\(/);

const uploader = fs.readFileSync("js/hshs-upload.js", "utf8");
assert.match(uploader, /function ensureStorage\(\)/);
assert.match(uploader, /\/js\/storage\.js\?v=/);
assert.match(uploader, /Promise\.all\(\[ensureStorage\(\), loadingReady\]\)/);
