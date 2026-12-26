(function () {
  'use strict';
  if (window.__hshsSwipe) return;
  window.__hshsSwipe = true;

  var ORDER = [
    'home', 'buzz', 'gallery', 'photos', 'videos', 'trending', 'chat',
    'spotlight', 'events', 'polls', 'memories', 'saved', 'search',
    'about', 'contact', 'settings'
  ];
  var LABELS = {
    home: 'Home', buzz: 'Vibe', gallery: 'Gallery', photos: 'Photos',
    videos: 'Studio', trending: 'Trending', chat: 'Chat', spotlight: 'Spotlight',
    events: 'Events', polls: 'Polls', memories: 'Memories', saved: 'Saved',
    search: 'Search', about: 'About', contact: 'Contact', settings: 'Settings'
  };
  var ALIAS = {
    '': 'home', index: 'home', vibe: 'buzz', clips: 'buzz',
    shorts: 'buzz', studio: 'videos', contat: 'contact'
  };
  var BLOCK_ROUTES = { admin: 1, login: 1, 'edit-profile': 1, upload: 1 };
  var CSS_VER = '261225sw4';
  var SETTLE_MS = 210;
  var NAV_FALLBACK_MS = 950;
  var RESET_FALLBACK_MS = 1600;

  var startX = 0, startY = 0;
  var samples = [];
  var tracking = false, axis = null, primed = null, dir = 1;
  var x = 0;
  var committing = false, pendingNav = null, pendingKey = null;
  var settleTimer = 0, navFallbackTimer = 0, resetTimer = 0;

  function isMobile() {
    try { return window.matchMedia('(max-width: 1024px)').matches; } catch (e) { return window.innerWidth <= 1024; }
  }
  function isReduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function width() {
    return window.innerWidth || document.documentElement.clientWidth || 390;
  }
  function addCss() {
    var existing = document.getElementById('hshs-swipe-css');
    if (existing) {
      if ((existing.getAttribute('href') || '').indexOf(CSS_VER) === -1) {
        existing.href = '/css/hshs-swipe.css?v=' + CSS_VER;
      }
      return;
    }
    var link = document.createElement('link');
    link.id = 'hshs-swipe-css';
    link.rel = 'stylesheet';
    link.href = '/css/hshs-swipe.css?v=' + CSS_VER;
    document.head.appendChild(link);
  }

  function currentKey() {
    var k = window.HshsPaths
      ? HshsPaths.key()
      : (location.pathname.split('/').filter(Boolean).pop() || 'home');
    k = String(k || '').toLowerCase().replace(/\.html$/, '');
    return ALIAS[k] || k || 'home';
  }
  function hrefFor(key) {
    if (key === 'home') return '/';
    return window.HshsPaths ? HshsPaths.href(key) : ('/' + key + '/');
  }
  function neighbor(d) {
    var cur = currentKey();
    var idx = ORDER.indexOf(cur);
    if (idx < 0) return null;
    var nextIdx = idx + d;
    if (nextIdx < 0 || nextIdx >= ORDER.length) return null;
    var key = ORDER[nextIdx];
    return {
      key: key,
      label: LABELS[key] || key,
      href: new URL(hrefFor(key), location.href).href,
      dir: d
    };
  }

  function stage() {
    var page = document.getElementById('hshs-page');
    if (!page || !page.parentNode) return null;
    var wrap = document.getElementById('hshs-swipe-stage');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'hshs-swipe-stage';
      page.parentNode.insertBefore(wrap, page);
      wrap.appendChild(page);
    }
    var next = document.getElementById('hshs-swipe-next');
    if (!next) {
      next = document.createElement('div');
      next.id = 'hshs-swipe-next';
      next.setAttribute('aria-hidden', 'true');
      document.body.appendChild(next);
    }
    return { wrap: wrap, page: page, next: next };
  }

  function clearTimers() {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
    if (navFallbackTimer) { clearTimeout(navFallbackTimer); navFallbackTimer = 0; }
    if (resetTimer) { clearTimeout(resetTimer); resetTimer = 0; }
  }

  function fillNext(n) {
    var s = stage();
    if (!s || !n) return;
    var html = '';
    if (window.HshsSkeleton && typeof window.HshsSkeleton.get === 'function') {
      html = window.HshsSkeleton.get(n.key);
    } else {
      html = '<div class="hshs-load-skel skel-page skel-page-' + n.key + '" aria-hidden="true">' +
        '<div class="skel-page-inner"><main class="skel-content skel-generic">' +
        '<div class="sk-block sk-line" style="width:42%;height:24px;margin-bottom:16px"></div>' +
        '<div class="sk-block" style="height:180px;border-radius:16px;margin-bottom:14px"></div>' +
        '<div class="sk-block sk-line" style="width:76%;height:14px;margin-bottom:10px"></div>' +
        '<div class="sk-block sk-line" style="width:52%;height:12px"></div>' +
        '</main></div></div>';
    }
    s.next.innerHTML = html;
  }

  function hasHorizontalScrollParent(el, dx) {
    var node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.id === 'hshs-page' || node.id === 'hshs-swipe-stage') break;
      var style;
      try { style = window.getComputedStyle(node); } catch (e) { style = null; }
      if (style && /(auto|scroll)/.test(style.overflowX || '') && node.scrollWidth > node.clientWidth + 4) {
        if (dx < 0 && node.scrollLeft + node.clientWidth < node.scrollWidth - 2) return true;
        if (dx > 0 && node.scrollLeft > 2) return true;
        if (node.matches && node.matches('.tabbar-rail, .vibe-tabs, .video-tabs, .trending-filters, .sp-filters, .featured-row, .hs-tabs, .events-tabs, .filter-bar, .category-filter, [role="tablist"], .gallery-chips, .photos-chips, .memories-rail')) {
          return true;
        }
      }
      node = node.parentElement;
    }
    return false;
  }

  function blocked(e) {
    if (!isMobile()) return true;
    var key = currentKey();
    if (BLOCK_ROUTES[key] || ORDER.indexOf(key) < 0) return true;
    var rootCls = document.documentElement.classList;
    if (!rootCls.contains('hshs-ready') && !rootCls.contains('hshs-js-ready')) return true;
    if (document.body.classList.contains('search-open')) return true;
    if (document.body.classList.contains('upload-open')) return true;
    if (document.body.classList.contains('poll-composer-open')) return true;
    var more = document.getElementById('moreSheet');
    if (more && more.classList.contains('open')) return true;
    var t = e.target;
    if (t && t.closest && t.closest(
      'input, textarea, select, [contenteditable="true"], ' +
      '.mobile-tabbar, .navbar, .video-player-modal, .clip-sheet, ' +
      '.sp-sheet:not([hidden]), .pf-modal:not([hidden]), .gallery-viewer:not([hidden]), ' +
      '.poll-composer, .hshs-upload-studio, .hshs-thread-compose, .hshs-rec-bar, ' +
      '.mm-modal, #epConfirmSheet, [role="dialog"], ' +
      '.tabbar-rail, .vibe-tabs, .video-tabs, .trending-filters, .sp-filters, ' +
      '.featured-row, .filter-bar, .category-filter, [role="tablist"], .gallery-chips, .photos-chips'
    )) return true;
    return false;
  }

  function setSwiping(active) {
    var s = stage();
    if (!s) return;
    s.wrap.classList.toggle('is-swiping', !!active);
    s.next.classList.toggle('is-visible', !!active);
  }

  function setSettling(active) {
    var s = stage();
    if (!s) return;
    s.wrap.classList.toggle('is-settling', !!active);
    s.next.classList.toggle('is-settling', !!active);
  }

  function paint(offset) {
    var s = stage();
    if (!s) return;
    var w = width();
    var p = Math.min(1, Math.abs(offset) / w);
    var scale = 1 - p * 0.025;
    s.page.style.transform = offset === 0 ? '' : ('translate3d(' + offset + 'px,0,0) scale(' + scale + ')');
    if (primed) {
      s.next.style.transform = 'translate3d(' + (offset + dir * w) + 'px,0,0)';
      s.next.style.opacity = String(0.7 + p * 0.3);
    } else {
      s.next.style.transform = 'translate3d(' + w + 'px,0,0)';
    }
  }

  function resetVisual() {
    clearTimers();
    committing = false;
    pendingNav = null;
    pendingKey = null;
    tracking = false;
    axis = null;
    x = 0;
    samples = [];
    primed = null;
    var s = stage();
    if (s) {
      s.wrap.classList.remove('is-swiping', 'is-settling');
      s.next.classList.remove('is-visible', 'is-settling');
      s.page.style.transform = '';
      s.next.style.transform = 'translate3d(' + width() + 'px,0,0)';
      s.next.style.opacity = '0';
      s.next.innerHTML = '';
    }
  }

  function recordSample(cx) {
    var now = Date.now();
    samples.push({ x: cx, t: now });
    while (samples.length > 2 && now - samples[0].t > 120) {
      samples.shift();
    }
  }

  function releaseVelocity(endX) {
    var now = Date.now();
    if (typeof endX === 'number' && !isNaN(endX)) {
      var prev = samples[samples.length - 1];
      if (!prev || endX !== prev.x) recordSample(endX);
    }
    if (samples.length < 2) return 0;
    var last = samples[samples.length - 1];
    // If finger paused noticeably before lifting, treat velocity as 0
    if (now - last.t > 110) return 0;
    // Use the most recent ~70ms segment so a reversal right before lift is preserved
    var anchor = samples[samples.length - 2];
    for (var i = samples.length - 2; i >= 0; i--) {
      if (last.t - samples[i].t <= 70) anchor = samples[i];
      else break;
    }
    var dt = Math.max(12, last.t - anchor.t);
    var v = (last.x - anchor.x) / dt;
    return isFinite(v) ? v : 0;
  }

  function hardNavigate(href) {
    try {
      location.assign(href);
    } catch (e) {
      location.href = href;
    }
  }

  function finishNav(href, key) {
    if (!href) { resetVisual(); return; }
    // Keep preview covering viewport until the new route actually renders
    if (typeof window.__hshsNavigate === 'function') {
      var settled = false;
      function done() {
        if (settled) return;
        if (key && currentKey() !== key) {
          // __hshsNavigate returned without switching routes — force hard navigation
          settled = true;
          clearTimers();
          hardNavigate(href);
          return;
        }
        settled = true;
        resetVisual();
      }
      navFallbackTimer = setTimeout(function () {
        if (settled) return;
        if (key && currentKey() !== key) {
          settled = true;
          hardNavigate(href);
        } else {
          resetVisual();
        }
      }, NAV_FALLBACK_MS);
      resetTimer = setTimeout(resetVisual, RESET_FALLBACK_MS);
      try {
        Promise.resolve(window.__hshsNavigate(href)).then(done, function () {
          if (settled) return;
          settled = true;
          clearTimers();
          hardNavigate(href);
        });
        return;
      } catch (e) {
        clearTimers();
        hardNavigate(href);
        return;
      }
    }
    hardNavigate(href);
  }

  function snapBack() {
    committing = false;
    pendingNav = null;
    pendingKey = null;
    clearTimers();
    if (isReduced()) { resetVisual(); return; }
    setSettling(true);
    x = 0;
    paint(0);
    settleTimer = setTimeout(resetVisual, SETTLE_MS + 30);
  }

  function commitNav(target) {
    if (!target || !target.href) { snapBack(); return; }
    committing = true;
    pendingNav = target.href;
    pendingKey = target.key;
    dir = target.dir;
    primed = target;
    clearTimers();
    var w = width();
    var exitX = dir > 0 ? -w : w;

    if (isReduced()) {
      x = exitX;
      paint(exitX);
      finishNav(target.href, target.key);
      return;
    }

    setSwiping(true);
    setSettling(true);
    // Double rAF guarantees the transition class is painted before changing transform
    requestAnimationFrame(function () {
      x = exitX;
      paint(exitX);
      settleTimer = setTimeout(function () {
        settleTimer = 0;
        var href = pendingNav;
        var key = pendingKey;
        if (!href) { resetVisual(); return; }
        finishNav(href, key);
      }, SETTLE_MS);
    });
  }

  function onStart(e) {
    if (committing) return;
    if (!e.touches || e.touches.length !== 1) return;
    if (blocked(e)) return;
    var t = e.touches[0];
    if (t.clientX < 14 || t.clientX > width() - 14) return;
    clearTimers();
    setSettling(false);
    tracking = true;
    axis = null;
    primed = null;
    pendingNav = null;
    pendingKey = null;
    startX = t.clientX;
    startY = t.clientY;
    x = 0;
    samples = [{ x: t.clientX, t: Date.now() }];
    stage();
  }

  function onMove(e) {
    if (committing || !tracking || !e.touches || e.touches.length !== 1) return;
    var t = e.touches[0];
    var dx = t.clientX - startX;
    var dy = t.clientY - startY;
    if (!axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        if (hasHorizontalScrollParent(e.target, dx)) {
          tracking = false;
          return;
        }
        axis = 'x';
      } else {
        axis = 'y';
        tracking = false;
        return;
      }
    }
    if (axis !== 'x') return;
    if (e.cancelable) e.preventDefault();
    recordSample(t.clientX);
    dir = dx < 0 ? 1 : -1;
    var n = neighbor(dir);
    if (!n) {
      primed = null;
      x = dx * 0.22;
      setSwiping(false);
      paint(x);
      return;
    }
    if (!primed || primed.href !== n.href) {
      primed = n;
      fillNext(n);
    }
    setSwiping(true);
    var w = width();
    x = Math.max(-w, Math.min(w, dx));
    paint(x);
  }

  function onEnd(e) {
    if (committing || !tracking) return;
    tracking = false;
    if (axis !== 'x') {
      if (Math.abs(x) > 0) resetVisual();
      return;
    }
    var endTouch = e && e.changedTouches && e.changedTouches[0];
    var vx = releaseVelocity(endTouch ? endTouch.clientX : undefined);
    var w = width();
    var target = primed;
    if (!target) {
      snapBack();
      return;
    }
    // Check if gesture is clearly canceling back toward origin
    var flickBack = (target.dir > 0 && vx > 0.55) || (target.dir < 0 && vx < -0.55);
    var flickForward = (target.dir > 0 && vx < -0.3) || (target.dir < 0 && vx > 0.3);
    var distOk = Math.abs(x) >= Math.min(88, w * 0.2);
    var strongDist = Math.abs(x) >= w * 0.38;
    var committed = strongDist || (!flickBack && (distOk || (flickForward && Math.abs(x) > 18)));
    if (!committed) {
      snapBack();
      return;
    }
    commitNav(target);
  }

  function onCancel() {
    if (committing || !tracking) return;
    tracking = false;
    snapBack();
  }

  document.addEventListener('hshs:page', function (e) {
    var page = e && e.detail && e.detail.page;
    // Ignore unrelated hshs:page events while animating out to a different target route
    if (committing && pendingKey && page && ALIAS[page] !== pendingKey && page !== pendingKey) {
      return;
    }
    resetVisual();
  });
  window.addEventListener('resize', function () {
    if (!isMobile() && !committing) resetVisual();
  });

  function boot() {
    addCss();
    stage();
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onCancel, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
