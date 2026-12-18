(function (global) {
  'use strict';
  var PAGE = 'admin';
  if (global['__hshs' + PAGE + 'PageModule']) return;
  global['__hshs' + PAGE + 'PageModule'] = true;
  function isPage() { var f=(window.HshsPaths?HshsPaths.key():''); return f===PAGE || (global.HshsRoute && global.HshsRoute.is(PAGE)); }
  function base() { return '/'; }
  function loadOnce(src, id) {
    return new Promise(function (res) {
      if (id && document.getElementById(id)) return res();
      var s = document.createElement('script'); if (id) s.id = id; s.src = src; s.async = false;
      s.onload = function () { res(); };
      s.onerror = function () {
        var msg = 'Failed to load script ' + src;
        if (id === 'hshs-leg-admin') window.__hshsAdminApiLoadError = (window.__hshsAdminApiLoadError || '') + ' ' + msg;
        console.error('[HSHS admin]', msg);
        res();
      };
      document.head.appendChild(s);
    });
  }
  function loadModule(src, id) {
    return new Promise(function (res, rej) {
      if (id && document.getElementById(id)) return res();
      var s = document.createElement('script'); if (id) s.id = id; s.type = 'module'; s.src = src;
      s.onload = function () { res(); };
      s.onerror = function () {
        var msg = 'Failed to load module ' + src;
        if (id === 'hshs-admin-api') window.__hshsAdminApiLoadError = msg;
        console.error('[HSHS admin]', msg);
        rej(new Error(msg));
      };
      document.head.appendChild(s);
    });
  }
  function loadCss(href, version) {
    if (document.querySelector('link[data-hshs-css="' + href + '"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base() + href + '?v=' + version;
    l.setAttribute('data-hshs-css', href); document.head.appendChild(l);
  }
  function waitForUser() {
    return new Promise(function (resolve) {
      if (window.hshsAuthState && window.hshsAuthState !== 'loading') {
        resolve(window.hshsAuthUser || null);
        return;
      }
      var done = false;
      function finish() {
        if (done || !window.hshsAuthState || window.hshsAuthState === 'loading') return;
        done = true;
        resolve(window.hshsAuthUser || null);
      }
      document.addEventListener('hshs:auth', finish);
      setTimeout(finish, 4000);
    });
  }
  async function mount() {
    if (!isPage() || !global.HshsRender) return;
    if (global['__hshs' + PAGE + 'Mounted']) return;
    var user = await waitForUser();
    if (!user) {
      location.replace('/login/?next=' + encodeURIComponent(location.pathname));
      return;
    }
    if (global.HshsShell) try { global.HshsShell.ensureShell(); } catch (e) {}
    var root = document.getElementById('hshs-page');
    if (!root) { root = document.createElement('div'); root.id = 'hshs-page'; document.body.appendChild(root); }
    document.documentElement.setAttribute('data-hshs-page', PAGE);
    var tpl = global.HshsTemplates && global.HshsTemplates[PAGE];
    if (tpl) { if (global.HshsRender.mountHTML) global.HshsRender.mountHTML(root, tpl); else root.innerHTML = tpl; }
    loadCss('css/admin.css', '261129reports1');
    loadCss('css/admin-media-manager.css', '261029live2');
    loadCss('css/admin-modern.css', '261129drop1');
    loadCss('css/admin-intelligence.css', '261129intel2');
    loadCss('css/admin-home-hero.css', '261130hero1');
    try {
      await loadModule(base() + 'js/admin-api.js?v=261206admin3', 'hshs-admin-api');
    } catch (err) {
      window.__hshsAdminApiLoadError = (err && err.message) || 'admin-api.js failed to load';
    }
    await loadOnce(base() + 'js/admin.js?v=261206admin3', 'hshs-leg-admin');
    await loadOnce(base() + 'js/spotlight-admin.js?v=261130hof1', 'hshs-spotlight-admin');
    await loadOnce(base() + 'js/admin-media-manager.js?v=261206admin3', 'hshs-admin-media-manager');
    await loadOnce(base() + 'js/admin-modernize.js?v=261129drop1', 'hshs-admin-modernize');
    await loadModule(base() + 'js/admin-intelligence.js?v=261206admin3', 'hshs-admin-intelligence');
    global['__hshs' + PAGE + 'Mounted'] = true;
    if (global.HshsRoute) global.HshsRoute.reveal();
  }
  function boot() {
    function go() { if (!isPage()) return; if (!global.HshsRender) { setTimeout(go, 40); return; } mount(); }
    if (global.HshsApp && global.HshsApp.whenReady) global.HshsApp.whenReady(go);
    else document.addEventListener('hshs:foundation-ready', go, { once: true });
    go(); setTimeout(go, 400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})(typeof window !== 'undefined' ? window : this);
