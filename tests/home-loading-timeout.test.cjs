const assert = require('node:assert/strict');
const fs = require('node:fs');

const slotsWrapper = fs.readFileSync('js/media-slots.js', 'utf8');
const slotsCore = fs.readFileSync('js/media-slots-core.js', 'utf8');
const home = fs.readFileSync('js/pages/home.js', 'utf8');
const bootstrap = fs.readFileSync('js/core/bootstrap.js', 'utf8');
const paint = fs.readFileSync('js/core/paint.js', 'utf8');
const mediaCards = fs.readFileSync('js/hshs-media-cards.js', 'utf8');
const dataBridge = fs.readFileSync('js/core/data.js', 'utf8');
const store = fs.readFileSync('js/hshs-store.js', 'utf8');
const events = fs.readFileSync('js/pages/events.js', 'utf8');
const memories = fs.readFileSync('js/pages/memories.js', 'utf8');

assert.match(slotsWrapper, /import\(["']\.\/media-slots-core\.js\?v=/, 'media slots should import the cache-busted same-origin core');
assert.doesNotMatch(slotsWrapper, /cdn\.jsdelivr\.net/, 'media slots should not depend on an external CDN');
assert.doesNotMatch(slotsCore, /AbortController|6500|setTimeout\s*\(/, 'slot data must not be aborted or completed by a timer');
assert.match(slotsCore, /hshs-slot-media-skeleton/, 'each slot card should keep its own media placeholder');
assert.match(slotsCore, /setCardMediaState\(card, mediaBox, "success"\)/, 'card readiness should follow its media load event');
assert.match(slotsCore, /setCardMediaState\(card, mediaBox, "error"\)/, 'failed media should settle as an error, not disappear silently');

assert.doesNotMatch(home, /function bounded\s*\(|bounded\(/, 'homepage requests must not use timeout fallbacks');
assert.doesNotMatch(home, /setTimeout\s*\(\s*showBootFallback|setTimeout\s*\(finish,\s*5000\)/, 'home boot and script loading must not complete by timer');
assert.match(home, /loadHomeStats\(\)\.then/, 'analytics should settle independently');
assert.match(home, /loadUpcomingEvents\(\)\.then/, 'events should settle independently');
assert.match(home, /renderFeaturedFallback/, 'featured content should have its own data fallback');
assert.match(home, /No moments shared yet — be the first to post for HSHS/, 'empty featured should show the single empty card');
assert.match(home, /function showHomeError/, 'home failures should use one banner helper');
assert.match(home, /Could not load HSHS World/, 'home failures should use the single banner copy');
assert.match(home, /id="homeErrorBanner"/, 'home failures should use one banner element');
assert.match(home, /hero\.querySelectorAll\('\.is-slot-loading'\)[\s\S]*?aria-busy', 'false'/, 'failed decorative hero slots should clear their loading state');
assert.match(home, /No upcoming events/, 'a successful empty events response should show an empty state');
assert.match(home, /if \(!tpl\)/, 'missing home template should be handled');

const bootstrapLoader = bootstrap.match(/function loadScript\([\s\S]*?\n  function ver/);
assert.ok(bootstrapLoader, 'bootstrap script loader exists');
assert.match(bootstrapLoader[0], /setTimeout/ , 'bootstrap script loads need a bounded timeout');
assert.match(bootstrapLoader[0], /8000/, 'bootstrap script timeout should be eight seconds');
assert.match(bootstrapLoader[0], /addEventListener\('load'/, 'bootstrap scripts should settle on load events');
assert.match(bootstrapLoader[0], /addEventListener\('error'/, 'bootstrap scripts should settle on error events');
const cssLoader = bootstrap.match(/function loadCssWait\([\s\S]*?\n  function loadTemplate/);
assert.ok(cssLoader, 'bootstrap stylesheet loader exists');
assert.match(cssLoader[0], /setTimeout\(finish,8000\)/, 'stylesheet loading should have an eight-second bound');
assert.match(cssLoader[0], /resolve\(\)/, 'stylesheet timeouts must resolve non-fatally');
assert.doesNotMatch(cssLoader[0], /reject\(/, 'stylesheet failures must never reject bootstrap');

assert.doesNotMatch(paint, /releaseStuckSkeletons|12000|15000/, 'section and page skeletons must never be removed by a timer');
assert.match(paint, /function trackMedia/, 'paint should expose media readiness tracking');
assert.match(paint, /function observeMedia[\s\S]*?MutationObserver/, 'dynamic cards should be observed for later media loads');
assert.doesNotMatch(mediaCards, /setTimeout\s*\(/, 'video poster generation must settle on media events, not a timer');
assert.doesNotMatch(dataBridge, /setTimeout|setInterval/, 'data readiness must use store/database events, not polling');
assert.match(store, /hshs:store-ready/, 'store should publish an explicit readiness event');
assert.doesNotMatch(events, /setTimeout|setInterval/, 'event sections must not rely on readiness timers');
assert.doesNotMatch(memories, /setTimeout|setInterval/, 'memory sections must not rely on readiness timers');

const database = fs.readFileSync('js/db.js', 'utf8');
assert.match(database, /pageSize = 500[\s\S]*?\.range\(offset, offset \+ pageSize - 1\)/, 'likes analytics should paginate beyond the Supabase response-row limit');
assert.match(database, /getUpcomingEvents[\s\S]*?catch[\s\S]*?throw/, 'upcoming events failures must throw instead of looking empty');
assert.match(database, /getFullYear\(\)[\s\S]*?getMonth\(\)[\s\S]*?getDate\(\)/, 'database upcoming events should use the visitor local calendar date');

console.log('Event-driven loading checks passed.');
