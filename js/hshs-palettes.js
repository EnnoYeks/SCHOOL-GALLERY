/**
 * Dusty Rose is the fixed site palette. Cards and surfaces stay consistent.
 * Buttons remain Amethyst via CSS.
 */
(function () {
  if (window.__hshsPalettes) return;
  window.__hshsPalettes = true;

  var KEY = 'hshs.palette.v1';
  var FIXED = 'dusty-rose';

  function apply() {
    document.documentElement.setAttribute('data-palette', FIXED);
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ id: FIXED }));
    } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var probe = getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim();
      if (probe) meta.setAttribute('content', probe);
    }
    return FIXED;
  }

  apply();
  document.addEventListener('hshs:auth', apply);
  document.addEventListener('hshs:profile', apply);
  window.HshsPalettes = { apply: apply, sync: apply, pick: function () { return FIXED; } };
})();
