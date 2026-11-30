const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("js/hshs-profile-cloud.js", "utf8");
assert.match(source, /storage\.upload\(file/);
assert.match(source, /Photo storage is not ready/);
assert.doesNotMatch(source, /fileToDataUrl|toDataURL\(/);
