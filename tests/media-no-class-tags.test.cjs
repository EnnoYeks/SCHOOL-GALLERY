const assert = require("node:assert/strict");
const fs = require("node:fs");

const db = fs.readFileSync("js/db.js", "utf8");
const worker = fs.readFileSync("worker/hshs-r2-sign.js", "utf8");

assert.equal((db.match(/class_tag:\s*null/g) || []).length, 3);
assert.doesNotMatch(db, /class_tag:\s*\w+\.classTag\s*\|\|\s*["']Campus["']/);
assert.match(worker, /const class_tag = null;/);
assert.match(worker, /class_tag: null, image_url:/);
