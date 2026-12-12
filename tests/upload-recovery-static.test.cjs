const assert = require("node:assert/strict");
const fs = require("node:fs");

const studio = fs.readFileSync("js/hshs-studio.js", "utf8");
const core = fs.readFileSync("js/hshs-studio-core.js", "utf8");
const upload = fs.readFileSync("js/hshs-upload.js", "utf8");
const shell = fs.readFileSync("js/mobile-shell.js", "utf8");
const auth = fs.readFileSync("js/hshs-auth-bridge.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");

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

assert.match(shell, /closeMore\(\);\s*openUpload\(\);/);
assert.match(shell, /async function openUpload\(\)/);
assert.match(shell, /hshs-upload\.js\?v=261203up1/);
assert.match(shell, /'hshs-upload'/);
assert.match(shell, /await window\.__hshsEnsureStudio\(\)/);
assert.match(shell, /Opening upload…/);
assert.match(shell, /Upload could not start\. Check your connection and tap \+ again\./);
assert.match(shell, /console\.error\('\[HSHS\] Upload could not start:'/);
assert.ok(shell.includes('var(--p-surface)'));
assert.ok(shell.includes('var(--p-mist)'));
assert.match(shell, /\}, 2500\)/);

assert.match(auth, /if \(sessionStorage\.getItem\('hshsAuthNudge'\) === '1'\)\s*\{\s*openUploadAfterReady\(\)\.catch/);
assert.match(html, /rel="prefetch" href="\/js\/hshs-studio-core\.js\?v=261203up1"/);
assert.match(html, /mobile-shell\.js\?v=261203up1/);

console.log("Upload recovery static checks passed.");
