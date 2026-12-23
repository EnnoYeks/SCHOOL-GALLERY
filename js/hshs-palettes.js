/**
 * Dusty Rose is the fixed site palette. Cards and surfaces stay consistent.
 * Buttons remain Amethyst via CSS.
 */
(function () {
  if (window.__hshsPalettes) return;
  window.__hshsPalettes = true;

  var KEY = 'hshs.palette.v1';
  var PREVIEW_KEY = 'hshs.siteConfig.preview.v1';
  var CACHE_KEY = 'hshs.siteConfig.cache.v1';
  var DEFAULT_PALETTE = 'amethyst';
  var ALLOWED = {
    'amethyst': 1, 'royal-sapphire': 1, 'midnight-emerald': 1, 'sunset-coral': 1,
    'arctic-ice': 1, 'champagne-gold': 1, 'dusty-rose': 1, 'cyber-lime': 1,
    'teal-ocean': 1, 'burnt-copper': 1
  };

  function resolvePalette() {
    try {
      var prev = JSON.parse(localStorage.getItem(PREVIEW_KEY) || 'null');
      if (prev && prev.theme && ALLOWED[prev.theme.palette]) return prev.theme.palette;
    } catch (e) {}
    try {
      var cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && cached.config && cached.config.theme && ALLOWED[cached.config.theme.palette]) return cached.config.theme.palette;
    } catch (e) {}
    if (window.HSHS_SITE_CONFIG && window.HSHS_SITE_CONFIG.theme && ALLOWED[window.HSHS_SITE_CONFIG.theme.palette]) {
      return window.HSHS_SITE_CONFIG.theme.palette;
    }
    return DEFAULT_PALETTE;
  }

  function apply(explicitId) {
    var chosen = (explicitId && ALLOWED[explicitId]) ? explicitId : resolvePalette();
    document.documentElement.setAttribute('data-palette', chosen);
    if (chosen !== DEFAULT_PALETTE) document.documentElement.setAttribute('data-custom-palette', '1');
    else document.documentElement.removeAttribute('data-custom-palette');
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ id: chosen }));
    } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var probe = getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim();
      if (probe) meta.setAttribute('content', probe);
    }
    return chosen;
  }

  apply();
  if (!window.__hshsSiteConfigLoaded && !document.getElementById('hshs-site-config-loader')) {
    var sc = document.createElement('script');
    sc.id = 'hshs-site-config-loader';
    sc.defer = true;
    sc.src = '/js/hshs-site-config.js?v=261223adm1';
    document.head.appendChild(sc);
  }
  document.addEventListener('hshs:auth', function () { apply(); });
  document.addEventListener('hshs:profile', function () { apply(); });
  window.HshsPalettes = { apply: apply, sync: apply, pick: function (id) { return apply(id); } };
})();
