(function (global) {
  'use strict';
  var PAGE = 'trending';
  if (global['__hshs' + PAGE + 'PageModule']) return;
  global['__hshs' + PAGE + 'PageModule'] = true;
  function isPage() { return global.HshsRoute ? global.HshsRoute.is(PAGE) : ((window.HshsPaths ? HshsPaths.key() : '') === PAGE); }
  function base() { return '/'; }
  function loadOnce(src, id) {
    return new Promise(function (resolve, reject) {
      if (id && document.getElementById(id)) return resolve();
      var s = document.createElement('script'); if (id) s.id = id;
      s.src = src; s.async = false; s.onload = resolve; s.onerror = function () { reject(new Error('Failed to load ' + src)); }; document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    if (document.querySelector('link[data-hshs-css="' + href + '"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base() + href + '?v=261002route1';
    l.setAttribute('data-hshs-css', href); document.head.appendChild(l);
  }
  function mount() {
    if (!isPage() || !global.HshsRender) return;
    if (global.HshsShell) try { global.HshsShell.ensureShell(); } catch (e) {}
    var root = document.getElementById('hshs-page');
    if (!root) { root = document.createElement('div'); root.id = 'hshs-page'; document.body.appendChild(root); }
    document.documentElement.setAttribute('data-hshs-page', PAGE);
    var tpl = global.HshsTemplates && global.HshsTemplates[PAGE];
    if (tpl && !document.getElementById('trendingGrid')) { if (global.HshsRender.mountHTML) global.HshsRender.mountHTML(root, tpl); else root.innerHTML = tpl; }
    loadCss('css/trending.css'); loadCss('css/hshs-hub.css'); loadCss('css/hshs-media-cards.css');
    import(base() + 'js/trending.js?v=261225sw4').then(function () {
      if (typeof global.startTrending === 'function') global.startTrending();
      return loadOnce(base() + 'js/hshs-discover-ui.js?v=261002route1', 'hshs-discover');
    }).then(function () {
      if (global.HshsDiscoverUi) global.HshsDiscoverUi.boot();
      if (global.HshsRoute) global.HshsRoute.reveal();
    }).catch(function (err) {
      console.error('[HSHS] Trending failed to load:', err);
      if (global.HshsRoute) global.HshsRoute.reveal();
    });
  }
  function boot() {
    function go() { if (!isPage()) return; if (!global.HshsRender) return; mount(); }
    if (global.HshsApp && typeof global.HshsApp.whenReady === 'function') global.HshsApp.whenReady(go);
    else if (global.HshsRender) go();
    else document.addEventListener('hshs:foundation-ready', go, { once: true });
    go();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
  document.addEventListener('hshs:page', function () { if (isPage()) mount(); });
})(typeof window !== 'undefined' ? window : this);
