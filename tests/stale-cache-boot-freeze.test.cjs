const assert = require('node:assert/strict');
const fs = require('node:fs');

const vercel = fs.readFileSync('vercel.json', 'utf8');
const shell = fs.readFileSync('js/mobile-shell.js', 'utf8');
const render = fs.readFileSync('js/core/render.js', 'utf8');
const route = fs.readFileSync('js/hshs-route.js', 'utf8');

// vercel.json must not mark /js or /css as immutable
assert.doesNotMatch(vercel, /\/js\/\(\.\*\).*immutable/, 'js cache must not be immutable');
assert.doesNotMatch(vercel, /\/css\/\(\.\*\).*immutable/, 'css cache must not be immutable');
assert.match(vercel, /\/js\/\(\.\*\).*max-age=0, must-revalidate/, 'js should revalidate');
assert.match(vercel, /\/css\/\(\.\*\).*max-age=0, must-revalidate/, 'css should revalidate');

// Navigation asset readiness is event-driven; no timer may complete a load.
const scriptLoader = shell.match(/function loadScript\([\s\S]*?\n  function loadCss/);
assert.ok(scriptLoader, 'mobile-shell loadScript exists');
assert.match(scriptLoader[0], /setTimeout/ , 'mobile-shell script loads need a bounded timeout');
assert.match(scriptLoader[0], /clearTimeout/ , 'mobile-shell script loads must clear their timeout after settling');
assert.match(scriptLoader[0], /addEventListener\('load'/, 'mobile-shell scripts must resolve on load');
assert.match(scriptLoader[0], /addEventListener\('error'/, 'mobile-shell scripts must reject on error');
const cssLoader = shell.match(/function loadCss\([\s\S]*?\n  function rootEl/);
assert.ok(cssLoader, 'mobile-shell loadCss exists');
assert.match(cssLoader[0], /setTimeout/, 'mobile-shell stylesheet loads need a bounded timeout');
assert.match(cssLoader[0], /clearTimeout/, 'mobile-shell stylesheet loads must clear their timeout after settling');
assert.match(cssLoader[0], /addEventListener\('load'/, 'mobile-shell stylesheets must resolve on load');
assert.match(cssLoader[0], /addEventListener\('error'/, 'mobile-shell stylesheets must reject on error');

assert.match(shell, /navigate\([^)]*\)\.catch\(function \(\) \{ location\.assign/, 'navigation failures should retain hard-navigation recovery');
assert.match(render, /clearPageContent/, 'template mounting must preserve the route skeleton');
assert.match(render, /observeMedia/, 'template mounts should register dynamic media tracking');
assert.match(render, /Keep the page skeleton over the template/, 'renderer should defer skeleton removal until route reveal');
assert.match(route, /hshs:page/, 'route controller should reveal after the destination page event');
const navigationVersion = shell.match(/var VER = '([^']+)'/);
assert.ok(navigationVersion, 'mobile navigation should define an asset cache version');
assert.match(navigationVersion[1], /^\d{6}[a-z0-9]+$/, 'mobile navigation cache version should use the project version format');
assert.match(shell, /'v=' \+ VER/, 'mobile navigation should apply its cache version to dynamically loaded assets');
['photos','polls','notifications','saved','profile','settings','chat','spotlight','trending','videos','about','contact','more'].forEach(function (page) {
  const source = fs.readFileSync('js/pages/' + page + '.js', 'utf8');
  assert.doesNotMatch(source, /setTimeout|setInterval/, page + ' should not poll for page readiness');
});

console.log('Event-driven navigation and cache checks passed.');
