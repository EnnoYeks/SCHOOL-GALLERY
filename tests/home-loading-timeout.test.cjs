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

assert.ok(home.includes('Home is taking longer than expected'), 'home should have a boot-time retry fallback');
assert.ok(home.includes('Featured media could not load'), 'failed slots should replace skeletons with an error state');
assert.ok(home.includes('loadUpcomingEvents'), 'homepage should request upcoming events from the database');
assert.ok(home.includes('No upcoming events'), 'homepage should show an empty state when no events exist');
assert.ok(home.includes('if (!tpl)'), 'missing home template should be handled');


const database = fs.readFileSync('js/db.js', 'utf8');
assert.match(database, /pageSize = 500[\s\S]*?\.range\(offset, offset \+ pageSize - 1\)/, 'likes analytics should paginate beyond the Supabase response-row limit');
assert.match(database, /getFullYear\(\)[\s\S]*?getMonth\(\)[\s\S]*?getDate\(\)/, 'database upcoming events should use the visitor local calendar date');

console.log('Homepage loading timeout checks passed.');
