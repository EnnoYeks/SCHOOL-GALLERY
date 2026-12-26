const assert = require("node:assert/strict");
const fs = require("node:fs");

const studio = fs.readFileSync("js/hshs-studio.js", "utf8");
const core = fs.readFileSync("js/hshs-studio-core.js", "utf8");
const shell = fs.readFileSync("js/mobile-shell.js", "utf8");
const auth = fs.readFileSync("js/hshs-auth-bridge.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const uploadHtml = fs.readFileSync("upload/index.html", "utf8");
const uploadPage = fs.readFileSync("js/pages/upload.js", "utf8");

assert.ok(core.length > 50000, "vendored Studio core should be the full source file");
assert.match(studio, /var coreLocal = "\/js\/hshs-studio-core\.js\?v=261203up1/);
assert.match(studio, /loadCore\(coreLocal\)/);
assert.doesNotMatch(studio, /coreCdn|cdn\.jsdelivr\.net/);
assert.doesNotMatch(studio, /raw\.githubusercontent\.com|coreRaw/);
assert.match(studio, /Timed out loading/);
assert.match(studio, /\}, 8000\)/);
assert.match(studio, /window\.__hshsStudioReady = ready/);
assert.match(studio, /hshs:studio-error/);
assert.match(studio, /hshs-studio-dock-fix\.js/);

assert.match(shell, /function openUpload\(\)/);
assert.match(shell, /location\.assign\(uploadUrlForCurrentPage\(\)\)/);
assert.match(shell, /function uploadUrlForCurrentPage\(\)/);
assert.match(shell, /closeMore\(\);\s*openUpload\(\);/);

assert.match(uploadHtml, /src="\/js\/config\.js/);
assert.match(uploadHtml, /src="\/js\/db\.js/);
assert.match(uploadHtml, /src="\/js\/storage\.js/);
assert.match(uploadHtml, /src="\/js\/pages\/upload\.js/);
assert.match(uploadPage, /async function publishAll\(e\)/);
assert.match(uploadPage, /window\.HshsStorage\.upload/);
assert.match(uploadPage, /window\.db\.createPost/);
assert.match(uploadPage, /window\.db\.createPhoto/);
assert.match(uploadPage, /window\.db\.createVideo/);
assert.match(uploadPage, /function saveDraftNow\(\)/);
assert.match(uploadPage, /function restoreDraft\(\)/);
assert.match(uploadPage, /async function loadEvents\(\)/);
assert.match(uploadPage, /eventId = dom\.event \? dom\.event\.value/);

assert.match(auth, /openUploadAfterReady\(\)/);
assert.match(html, /rel="prefetch" href="\/js\/hshs-studio-core\.js\?v=261203up1"/);
assert.match(html, /mobile-shell\.js\?v=261203up1/);
assert.ok(shell.includes('var(--p-surface)'));
assert.ok(shell.includes('var(--p-mist)'));

console.log("Upload route and publishing flow checks passed.");
