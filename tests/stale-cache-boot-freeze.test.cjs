const assert = require('node:assert/strict');
const fs = require('node:fs');

const vercel = fs.readFileSync('vercel.json', 'utf8');
const shell = fs.readFileSync('js/mobile-shell.js', 'utf8');

// vercel.json must not mark /js or /css as immutable
assert.doesNotMatch(vercel, /\/js\/\(\.\*\).*immutable/, 'js cache must not be immutable');
assert.doesNotMatch(vercel, /\/css\/\(\.\*\).*immutable/, 'css cache must not be immutable');
assert.match(vercel, /\/js\/\(\.\*\).*max-age=0, must-revalidate/, 'js should revalidate');
assert.match(vercel, /\/css\/\(\.\*\).*max-age=0, must-revalidate/, 'css should revalidate');

// mobile-shell loadScript has a timeout
assert.match(shell, /function loadScript/, 'loadScript exists');
assert.match(shell, /setTimeout\(function \(\) \{ resolve\(\); \}, 6000\)/, 'loadScript should time out after 6000 ms');

// navigate() calls have a .catch fallback
assert.match(shell, /navigate\([^)]*\)\.catch\(function \(\) \{ location\.assign/, 'navigate calls should fall back with .catch');

console.log('Stale cache and boot freeze checks passed.');
