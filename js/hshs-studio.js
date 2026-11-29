(function () {
  if (window.__hshsStudioLoader) return;
  window.__hshsStudioLoader = true;
  var CDN = "https://cdn.jsdelivr.net/gh/EnnoYeks/SCHOOL-GALLERY@ce906cf3e27d744c35f26b2bbee33620a7814b21/js/hshs-studio.js";
  var FIX = (function () {
    try {
      var s = document.querySelector('script[src*="hshs-studio"]');
      if (s && s.src) return s.src.replace(/hshs-studio\.js.*/, "hshs-studio-dock-fix.js?v=261129dock4");
    } catch (e) {}
    var base = location.pathname.indexOf("/index/") !== -1 ? "../js/" : "js/";
    return base + "hshs-studio-dock-fix.js?v=261129dock4";
  })();
  // Force latest compose/type styles
  try {
    var existing = document.getElementById('hshs-studio-css');
    var href = (location.pathname.indexOf('/index/') !== -1 ? '../' : '') + 'css/hshs-studio.css?v=261129type1';
    if (existing) existing.href = href;
    else {
      var link = document.createElement('link');
      link.id = 'hshs-studio-css';
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  } catch (e) {}
  function load(src, cb) {
    var el = document.createElement("script");
    el.src = src;
    el.async = false;
    el.onload = function () { if (cb) cb(); };
    el.onerror = function () { console.error("[HSHS] failed to load", src); if (cb) cb(); };
    document.head.appendChild(el);
  }
  load(CDN, function () { load(FIX); });
})();
