const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("api/admin/spotlight.js", "utf8");
const match = source.match(/const isValidDateOnly = \(value\) => \{[\s\S]*?\n\};/);
assert.ok(match, "spotlight API must define strict date-only validation");

const isValidDateOnly = new Function(match[0] + "\nreturn isValidDateOnly;")();

assert.equal(isValidDateOnly("2026-08-15"), true);
assert.equal(isValidDateOnly("2024-02-29"), true);
assert.equal(isValidDateOnly("2026-02-29"), false);
assert.equal(isValidDateOnly("2026-02-31"), false);
assert.equal(isValidDateOnly("2026-13-01"), false);
assert.equal(isValidDateOnly("2026-00-10"), false);
assert.equal(isValidDateOnly("not-a-date"), false);
assert.equal(isValidDateOnly("2026-8-5"), false);
