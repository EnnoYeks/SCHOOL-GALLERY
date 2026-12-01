const assert = require('node:assert/strict');
const fs = require('node:fs');

const slotsWrapper = fs.readFileSync('js/media-slots.js', 'utf8');
const slotsCore = fs.readFileSync('js/media-slots-core.js', 'utf8');
const home = fs.readFileSync('js/pages/home.js', 'utf8');
const bootstrap = fs.readFileSync('js/core/bootstrap.js', 'utf8');

assert.match(slotsWrapper, /import\(["']\.\/media-slots-core\.js["']\)/, 'media slots should import same-origin local core');
assert.doesNotMatch(slotsWrapper, /cdn\.jsdelivr\.net/, 'media slots should not depend on an external CDN');
assert.match(slotsCore, /AbortController/, 'slots fetch should be abortable');
assert.match(slotsCore, /6500/, 'slots fetch should have a bounded timeout');
assert.match(home, /bounded\(import\([\s\S]*?8000/, 'home slot loading should be bounded');
assert.match(home, /bounded\(loadHomeStats\(\),\s*6500/, 'analytics should not block the home render');
assert.match(home, /setTimeout\(finish, 5000\)/, 'home media-card script loading should have a fallback timeout');
assert.match(bootstrap, /setTimeout\(function\(\)[\s\S]*?8000/, 'bootstrap scripts should time out instead of waiting forever');

console.log('Homepage loading timeout checks passed.');
