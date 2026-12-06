(function (global) {
  'use strict';
  var PAGE = 'videos';
  if (global.__hshsvideosPageModule) return;
  global.__hshsvideosPageModule = true;

  function isPage() {
    if (window.HshsPaths) return HshsPaths.key() === 'videos';
    if (document.documentElement.getAttribute('data-hshs-page') === 'videos') return true;
    return !!document.getElementById('videosContainer');
  }
  function loadOnce(src, id) {
    return new Promise(function (resolve) {
      if (id && document.getElementById(id)) return resolve();
      var s = document.createElement('script');
      if (id) s.id = id;
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    if (document.querySelector('link[data-hshs-css="' + href + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = '/' + href + '?v=261206cards1';
    l.setAttribute('data-hshs-css', href);
    document.head.appendChild(l);
  }
  function mountTemplate() {
    var root = document.getElementById('hshs-page');
    if (!root) {
      root = document.createElement('div');
      root.id = 'hshs-page';
      document.body.appendChild(root);
    }
    if (document.getElementById('videosContainer')) return true;
    var tpl = global.HshsTemplates && global.HshsTemplates[PAGE];
    if (!tpl) return !!document.getElementById('videosContainer');
    if (global.HshsRender && global.HshsRender.mountHTML) global.HshsRender.mountHTML(root, tpl);
    else root.innerHTML = tpl;
    document.documentElement.setAttribute('data-hshs-page', PAGE);
    return true;
  }
  async function mount() {
    if (!isPage()) return;
    if (global.HshsShell) try { global.HshsShell.ensureShell(); } catch (e) {}
    loadCss('css/videos.css');
    loadCss('css/vibe.css');
    loadCss('css/hshs-hub.css');
    loadCss('css/hshs-media-cards.css');
    if (!mountTemplate()) return;
    await loadOnce('/js/hshs-media-cards.js?v=261206cards1', 'hshs-media-cards');
    await loadOnce('/js/videos.js?v=261206cards1', 'hshs-leg-videos');
    try {
      if (typeof global.startVideos === 'function') global.startVideos();
      else if (global.VideosPage) new global.VideosPage();
    } catch (e) {
      console.warn('[HSHS] Videos controller start failed', e);
    }
  }
  function boot() {
    function go() { if (isPage()) mount(); }
    if (global.HshsApp && global.HshsApp.ready) {
      global.HshsApp.ready.then(go);
    } else {
      go();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  document.addEventListener('hshs:page', function () { if (isPage()) mount(); });
})(typeof window !== 'undefined' ? window : this);
