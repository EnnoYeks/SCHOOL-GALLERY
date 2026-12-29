const assert = require("node:assert/strict");
const fs = require("node:fs");

const studio = fs.readFileSync("js/hshs-studio.js", "utf8");
const core = fs.readFileSync("js/hshs-studio-core.js", "utf8");
const upload = fs.readFileSync("js/hshs-upload.js", "utf8");
const shell = fs.readFileSync("js/mobile-shell.js", "utf8");
const uploadPage = fs.readFileSync("js/pages/upload.js", "utf8");
const html = fs.readFileSync("upload/index.html", "utf8");

assert.ok(core.length > 50000, "vendored Studio core should be the full source file");
assert.match(studio, /\/js\/hshs-studio-core\.js\?v=261203up1/);
assert.match(studio, /loadCore\(coreLocal\)/);
assert.doesNotMatch(studio, /coreCdn|cdn\.jsdelivr\.net/);
assert.doesNotMatch(studio, /raw\.githubusercontent\.com|coreRaw/);
assert.match(studio, /Timed out loading/);
assert.match(studio, /\}, 8000\)/);
assert.match(studio, /window\.__hshsStudioReady = ready/);
assert.match(studio, /hshs:studio-error/);

assert.match(upload, /function loadScript\(src\)/);
assert.match(upload, /Timed out loading/);
assert.match(upload, /\}, 8000\)/);
assert.match(upload, /window\.__hshsEnsureStudio = ensureStudio/);

assert.match(shell, /function openUpload\(\)\s*\{\s*location\.assign\(uploadUrlForCurrentPage\(\)\);\s*\}/);
assert.match(shell, /return dest \? '\/upload\?from=' \+ encodeURIComponent\(dest\) : '\/upload';/);
assert.match(html, /src="\/js\/config\.js/);
assert.match(html, /src="\/js\/db\.js/);
assert.match(html, /src="\/js\/storage\.js/);
assert.match(html, /src="\/js\/pages\/upload\.js/);
assert.match(uploadPage, /window\.HshsStorage\.upload\(/);
assert.match(uploadPage, /window\.db\.createPost\(/);
assert.match(uploadPage, /window\.db\.createPhoto\(/);
assert.match(uploadPage, /window\.db\.createVideo\(/);

console.log("Upload route and backend wiring checks passed.");
