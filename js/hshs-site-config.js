/* HSHS World — Site-wide customization applier
 * Reads published settings from GET /api/site-config and optional local admin preview.
 * Applies theme palette, announcement banner, maintenance notice, home hero copy, and footer info.
 */
(function (g) {
  'use strict';
  if (g.__hshsSiteConfigLoaded) return;
  g.__hshsSiteConfigLoaded = true;

  var PREVIEW_KEY = 'hshs.siteConfig.preview.v1';
  var CACHE_KEY = 'hshs.siteConfig.cache.v1';
  var DISMISS_KEY = 'hshs.announcement.dismissed.v1';

  var DEFAULTS = {
    branding: {
      siteName: 'HSHS World',
      schoolName: 'HAWTHORNE SCRIBNER HIGH SCHOOL',
      motto: 'Educate Engage Empower.',
      email: 'info@hshs.ac.ug',
      phone: '+256 200 946933',
      address: 'Bududa Kikholo',
      anniversaryDate: '2026-08-15',
      footerTagline: 'The digital home for school moments, creativity, achievements and community.'
    },
    theme: {
      palette: 'amethyst',
      enableParticles: true
    },
    announcement: {
      enabled: false,
      text: '',
      ctaLabel: '',
      ctaUrl: '',
      tone: 'info'
    },
    hero: {
      pill: 'Welcome to',
      title: 'HSHS WORLD',
      subtitle: 'Your school. One world.\nPhotos, Vibe, Studio and memories.',
      description: 'The HSHS home for school moments, achievements and community.',
      primaryLabel: 'Explore Feed',
      primaryUrl: '/gallery/',
      secondaryLabel: 'Learn More',
      secondaryUrl: '/about/'
    },
    features: {
      enableComments: true,
      enableLikes: true,
      enableSharing: true,
      enableLiveChat: true,
      enableNominations: true,
      maintenanceMode: false,
      maintenanceMessage: 'We are making quick updates to HSHS World. Some features may be temporarily paused.'
    }
  };

  var VALID_PALETTES = {
    'amethyst': 1, 'royal-sapphire': 1, 'midnight-emerald': 1, 'sunset-coral': 1,
    'arctic-ice': 1, 'champagne-gold': 1, 'dusty-rose': 1, 'cyber-lime': 1,
    'teal-ocean': 1, 'burnt-copper': 1
  };

  function safeUrl(raw, fallback) {
    var s = String(raw || '').trim();
    if (!s) return fallback || '';
    if (s.charAt(0) === '/' && s.charAt(1) !== '/' && s.indexOf('\\') === -1) return s;
    try {
      var u = new URL(s);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    } catch (e) {}
    return fallback || '';
  }

  function mergeConfig(base, override) {
    var o = override && typeof override === 'object' ? override : {};
    return {
      branding: Object.assign({}, base.branding, o.branding || {}),
      theme: Object.assign({}, base.theme, o.theme || {}),
      announcement: Object.assign({}, base.announcement, o.announcement || {}),
      hero: Object.assign({}, base.hero, o.hero || {}),
      features: Object.assign({}, base.features, o.features || {})
    };
  }

  function readJson(store, key) {
    try { return JSON.parse(store.getItem(key) || 'null'); } catch (e) { return null; }
  }

  function getActiveConfig() {
    var preview = readJson(localStorage, PREVIEW_KEY);
    if (preview && typeof preview === 'object') return mergeConfig(DEFAULTS, preview);
    var cached = readJson(sessionStorage, CACHE_KEY);
    if (cached && cached.config) return mergeConfig(DEFAULTS, cached.config);
    return mergeConfig(DEFAULTS, null);
  }

  function applyPalette(paletteId) {
    var id = VALID_PALETTES[paletteId] ? paletteId : 'amethyst';
    document.documentElement.setAttribute('data-palette', id);
    try { sessionStorage.setItem('hshs.palette.v1', JSON.stringify({ id: id })); } catch (e) {}
    if (id !== 'amethyst') {
      document.documentElement.setAttribute('data-custom-palette', '1');
    } else {
      document.documentElement.removeAttribute('data-custom-palette');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var bg = getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim();
      if (bg) meta.setAttribute('content', bg);
    }
  }

  function renderBanner(cfg) {
    var existing = document.getElementById('hshsSiteBanner');
    var maint = cfg.features && cfg.features.maintenanceMode && !/^\/admin(\/|$)/.test(location.pathname);
    var showAnnouncement = cfg.announcement && cfg.announcement.enabled && String(cfg.announcement.text || '').trim();
    if (!maint && !showAnnouncement) {
      if (existing) existing.remove();
      return;
    }

    var text = maint ? String(cfg.features.maintenanceMessage || DEFAULTS.features.maintenanceMessage) : String(cfg.announcement.text || '');
    var tone = maint ? 'warning' : (['info', 'accent', 'success', 'warning'].indexOf(cfg.announcement.tone) !== -1 ? cfg.announcement.tone : 'info');
    var sig = (maint ? 'maint:' : 'ann:') + text;
    if (!maint) {
      try { if (sessionStorage.getItem(DISMISS_KEY) === sig) { if (existing) existing.remove(); return; } } catch (e) {}
    }

    var el = existing;
    if (!el) {
      el = document.createElement('div');
      el.id = 'hshsSiteBanner';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      if (document.body) document.body.insertBefore(el, document.body.firstChild);
    }
    el.className = 'hshs-site-banner tone-' + tone;
    el.replaceChildren();

    var icon = document.createElement('i');
    icon.className = maint ? 'fa-solid fa-screwdriver-wrench' : 'fa-solid fa-bullhorn';
    icon.setAttribute('aria-hidden', 'true');
    el.appendChild(icon);

    var span = document.createElement('span');
    span.className = 'hshs-site-banner-text';
    span.textContent = text;
    el.appendChild(span);

    if (!maint && cfg.announcement.ctaLabel) {
      var href = safeUrl(cfg.announcement.ctaUrl, '');
      if (href) {
        var link = document.createElement('a');
        link.className = 'hshs-site-banner-cta';
        link.href = href;
        link.textContent = cfg.announcement.ctaLabel;
        el.appendChild(link);
      }
    }

    if (!maint) {
      var close = document.createElement('button');
      close.type = 'button';
      close.className = 'hshs-site-banner-close';
      close.setAttribute('aria-label', 'Dismiss announcement');
      close.innerHTML = '&times;';
      close.addEventListener('click', function () {
        try { sessionStorage.setItem(DISMISS_KEY, sig); } catch (e) {}
        el.remove();
      });
      el.appendChild(close);
    }
  }

  function applyHomeHeroAndFooter(cfg) {
    var hero = document.querySelector('.vibe-hero-copy');
    if (hero && cfg.hero) {
      var pill = hero.querySelector('.vibe-pill');
      var h1 = hero.querySelector('h1');
      var sub = hero.querySelector('.vibe-sub');
      var desc = hero.querySelector('.vibe-desc');
      var primary = hero.querySelector('.vibe-btn-primary');
      var secondary = hero.querySelector('.vibe-btn-ghost');
      if (pill && cfg.hero.pill) pill.textContent = cfg.hero.pill;
      if (h1 && cfg.hero.title) h1.textContent = cfg.hero.title;
      if (sub && cfg.hero.subtitle) {
        sub.replaceChildren();
        String(cfg.hero.subtitle).split(/\r?\n/).forEach(function (line, i) {
          if (i > 0) sub.appendChild(document.createElement('br'));
          sub.appendChild(document.createTextNode(line));
        });
      }
      if (desc && cfg.hero.description) desc.textContent = cfg.hero.description;
      if (primary) {
        if (cfg.hero.primaryLabel) {
          primary.replaceChildren();
          var pi = document.createElement('i');
          pi.className = 'fas fa-play';
          primary.appendChild(pi);
          primary.appendChild(document.createTextNode(' ' + cfg.hero.primaryLabel));
        }
        var phref = safeUrl(cfg.hero.primaryUrl, '');
        if (phref) primary.setAttribute('href', phref);
      }
      if (secondary) {
        if (cfg.hero.secondaryLabel) {
          secondary.replaceChildren();
          var si = document.createElement('i');
          si.className = 'fas fa-circle-info';
          secondary.appendChild(si);
          secondary.appendChild(document.createTextNode(' ' + cfg.hero.secondaryLabel));
        }
        var shref = safeUrl(cfg.hero.secondaryUrl, '');
        if (shref) secondary.setAttribute('href', shref);
      }
    }

    var footer = document.querySelector('.home-footer');
    if (footer && cfg.branding) {
      var fh = footer.querySelector('h3');
      var fp = footer.querySelector('p');
      var fb = footer.querySelector('.home-footer-bottom');
      if (fh && cfg.branding.siteName) fh.textContent = cfg.branding.siteName.toUpperCase();
      if (fp && cfg.branding.footerTagline) fp.textContent = cfg.branding.footerTagline;
      if (fb && cfg.branding.siteName && cfg.branding.motto) {
        fb.textContent = cfg.branding.siteName + ' · ' + cfg.branding.motto;
      }
    }
  }

  function applyAll(cfg) {
    var active = mergeConfig(DEFAULTS, cfg || getActiveConfig());
    g.HSHS_SITE_CONFIG = active;
    if (g.CONFIG) {
      g.CONFIG.app = Object.assign({}, g.CONFIG.app || {}, {
        name: active.branding.siteName,
        school: active.branding.schoolName,
        schoolMotto: active.branding.motto,
        schoolEmail: active.branding.email,
        schoolPhone: active.branding.phone,
        schoolAddress: active.branding.address,
        schoolAnniversaryDate: active.branding.anniversaryDate
      });
      g.CONFIG.features = Object.assign({}, g.CONFIG.features || {}, {
        enableComments: active.features.enableComments,
        enableLikes: active.features.enableLikes,
        enableSharing: active.features.enableSharing,
        enableLiveChat: active.features.enableLiveChat
      });
      g.CONFIG.theme = Object.assign({}, g.CONFIG.theme || {}, {
        enableParticles: active.theme.enableParticles
      });
    }
    applyPalette(active.theme && active.theme.palette);
    if (document.body) {
      renderBanner(active);
      applyHomeHeroAndFooter(active);
    }
    document.dispatchEvent(new CustomEvent('hshs:site-config', { detail: active }));
    return active;
  }

  async function refresh() {
    var preview = readJson(localStorage, PREVIEW_KEY);
    if (preview) {
      applyAll(preview);
      return { config: mergeConfig(DEFAULTS, preview), source: 'preview' };
    }
    try {
      var res = await fetch('/api/site-config', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      if (data && data.config) {
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ config: data.config, ts: Date.now() })); } catch (e) {}
        applyAll(data.config);
        return data;
      }
    } catch (e) {}
    return { config: applyAll(getActiveConfig()), source: 'defaults' };
  }

  g.HshsSiteConfig = {
    DEFAULTS: DEFAULTS,
    PREVIEW_KEY: PREVIEW_KEY,
    apply: applyAll,
    refresh: refresh,
    get: getActiveConfig,
    hasPreview: function () { return !!readJson(localStorage, PREVIEW_KEY); },
    savePreview: function (cfg) {
      var merged = mergeConfig(DEFAULTS, cfg);
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(merged));
      try { sessionStorage.removeItem(DISMISS_KEY); } catch (e) {}
      applyAll(merged);
      return merged;
    },
    clearPreview: function () {
      localStorage.removeItem(PREVIEW_KEY);
      refresh();
    },
    setPublishedCache: function (cfg) {
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ config: cfg, ts: Date.now() })); } catch (e) {}
      localStorage.removeItem(PREVIEW_KEY);
      try { sessionStorage.removeItem(DISMISS_KEY); } catch (e) {}
      applyAll(cfg);
    }
  };

  // Apply cached/preview synchronously to prevent flash.
  applyAll(getActiveConfig());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      applyAll(getActiveConfig());
      refresh();
    }, { once: true });
  } else {
    refresh();
  }
  document.addEventListener('hshs:page', function () {
    setTimeout(function () { applyAll(getActiveConfig()); }, 40);
  });
})(typeof window !== 'undefined' ? window : this);
