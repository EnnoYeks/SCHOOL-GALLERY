(function () {
  if (window.__hshsStudioLoader) return;
  window.__hshsStudioLoader = true;
  var CDN = "https://cdn.jsdelivr.net/gh/EnnoYeks/SCHOOL-GALLERY@ce906cf3e27d744c35f26b2bbee33620a7814b21/js/hshs-studio.js";
  var FIX = (function () {
    try {
      var s = document.querySelector('script[src*="hshs-studio"]');
      if (s && s.src) return s.src.replace(/hshs-studio\.js.*/, "hshs-studio-dock-fix.js?v=261129dock3");
    } catch (e) {}
    var base = location.pathname.indexOf("/index/") !== -1 ? "../js/" : "js/";
    return base + "hshs-studio-dock-fix.js?v=261129dock3";
  })();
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
