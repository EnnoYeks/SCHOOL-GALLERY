(function () {
  if (window.__hshsUpload) return;
  var parts = 4;
  var loaded = 0;
  function loadNext() {
    if (loaded >= parts) {
      try {
        (0, eval)(window.__HSHS_SRC);
      } catch (e) {
        console.error('[HSHS] studio assemble failed', e);
        window.__hshsOpenUpload = function () { alert('Studio load failed'); };
      }
      return;
    }
    var s = document.createElement('script');
    s.src = (function () {
      var base = '';
      try {
        var x = document.querySelector('script[src*="hshs-upload"]');
        if (x && x.src) base = x.src.replace(/js\/hshs-upload\.js.*$/, '');
      } catch (e) {}
      return (base || '') + 'js/studio-src/part' + loaded + '.js?v=261129desk1';
    })();
    s.onload = function () { loaded++; loadNext(); };
    s.onerror = function () { console.error('[HSHS] part load failed', loaded); loaded++; loadNext(); };
    document.head.appendChild(s);
  }
  loadNext();
})();
