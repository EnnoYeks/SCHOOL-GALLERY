(function (global) {
  'use strict';

  // Clean app paths. Always /page — never .html, and no required trailing slash.
  var HSHS_PAGES = {
    home: 1, gallery: 1, photos: 1, videos: 1, trending: 1, spotlight: 1,
    polls: 1, memories: 1, more: 1, search: 1, about: 1, contact: 1,
    profile: 1, settings: 1, notifications: 1, saved: 1, buzz: 1, chat: 1,
    admin: 1, login: 1, "edit-profile": 1
  };
  function hshsKey(path) {
    var p = String(path == null ? (location.pathname || "/") : path);
    if (/^(?:https?:)?\/\//i.test(p)) {
      try { p = new URL(p, location.origin).pathname; } catch (e) {}
    }
    p = p.split("?")[0].split("#")[0];
    p = p.replace(/\\/g, "/");
    p = p.replace(/\/index\.html$/i, "/");
    p = p.replace(/\.html$/i, "");
    p = p.replace(/\/index\//gi, "/");
    p = p.replace(/^\.\//, "").replace(/^\.\.\//, "");
    var parts = p.split("/").filter(Boolean);
    var seg = (parts.pop() || "home").toLowerCase();
    if (seg === "index") seg = "home";
    if (seg === "contat") seg = "contact";
    if (seg === "clips" || seg === "shorts" || seg === "vibe") seg = "buzz";
    if (seg === "studio") seg = "videos";
    return seg;
  }
  function hshsHref(name) {
    var raw = String(name || "");
    if (/^(?:https?:)?\/\//i.test(raw)) {
      try {
        var u = new URL(raw, location.origin);
        raw = u.pathname + u.search + u.hash;
      } catch (e) {}
    }
    var hash = "";
    var hi = raw.indexOf("#");
    if (hi !== -1) { hash = raw.slice(hi); raw = raw.slice(0, hi); }
    var q = "";
    var qi = raw.indexOf("?");
    if (qi !== -1) { q = raw.slice(qi); raw = raw.slice(0, qi); }
    raw = raw.replace(/^\.\//, "").replace(/^(\.\.\/)+/, "").replace(/^\/+/, "");
    if (!raw || raw === "index" || raw === "index.html") return "/" + q + hash;
    var key = hshsKey(raw);
    if (!key || key === "home") return "/" + q + hash;
    return "/" + key + q + hash;
  }
  global.HshsPaths = { key: hshsKey, href: hshsHref, pages: HSHS_PAGES };
  try {
    var now = hshsKey(location.pathname);
    if (now && now !== "home") document.documentElement.setAttribute("data-hshs-page", now);
  } catch (e) {}

  if (global.HshsPaint) return;

  function paintNow() {
    var root = document.documentElement;
    root.classList.add('hshs-ready', 'hshs-js-first');
    root.classList.remove('hshs-booting', 'hshs-js-booting');
    global.__hshsBootDone = true;
    global.__hshsRevealQueued = true;
    ['hshs-boot', 'hshs-tt-overlay'].forEach(function (id) {
      var node = document.getElementById(id);
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });
    // Skeletons and home background stay. Real mounts remove them.
  }

  function section(host, state, opts) {
    opts = opts || {};
    if (!host) return;
    host.setAttribute('data-hshs-state', state);
    host.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    var old = host.querySelector(':scope > .hshs-section-state');
    if (old) old.parentNode.removeChild(old);
    if (state === 'loading') {
      host.insertAdjacentHTML('afterbegin', opts.skeleton || '<div class="hshs-section-state hshs-section-skel" role="status" aria-label="Loading"><span></span><span></span><span></span></div>');
      return;
    }
    if (state === 'success') return;
    var html = state === 'error'
      ? (opts.error || '<div class="hshs-section-state hshs-error"><strong>Could not load this section</strong><button type="button" class="hshs-retry-pill" data-hshs-retry>Retry</button></div>')
      : (opts.empty || '<div class="hshs-section-state hshs-empty"><strong>Nothing here yet</strong></div>');
    host.insertAdjacentHTML('beforeend', html);
    var retry = host.querySelector('[data-hshs-retry]');
    if (retry && typeof opts.onRetry === 'function') retry.addEventListener('click', opts.onRetry);
  }


  paintNow();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintNow);
  else paintNow();
  global.__hshsRevealPage = paintNow;

  // Section placeholders are removed only by the section's own success, empty, or error transition.

  function repeat(html, n) {
    n = n || 1;
    var out = '';
    for (var i = 0; i < n; i++) out += html;
    return out;
  }
  var markup = {
    feed: function (n) {
      return repeat('<article class="hshs-sk-card" aria-hidden="true"><div class="hshs-sk-media"></div><div class="hshs-sk-copy"><span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span></div><div class="hshs-sk-acts"><i></i><i></i><i></i><i></i></div></article>', n || 4);
    },
    poll: function (n) {
      return repeat('<article class="hshs-sk-poll" aria-hidden="true"><span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span><span class="hshs-sk-bar"></span><span class="hshs-sk-bar"></span><span class="hshs-sk-bar short"></span></article>', n || 2);
    },
    notif: function (n) {
      return repeat('<div class="hshs-sk-row" aria-hidden="true"><i class="hshs-sk-ava"></i><span class="hshs-sk-copy"><b></b><em></em></span></div>', n || 5);
    },
    buzz: function () {
      return '<article class="hshs-sk-buzz" aria-hidden="true"><div class="hshs-sk-buzz-media"></div><div class="hshs-sk-buzz-cap"><b></b><em></em></div><div class="hshs-sk-buzz-rail"><i></i><i></i><i></i></div></article>';
    },
    memory: function (n) {
      return repeat('<article class="hshs-sk-mem" aria-hidden="true"></article>', n || 4);
    },
    empty: function (title, sub) {
      return '<div class="hshs-section-state hshs-empty"><strong>' + (title || 'Nothing here yet') + '</strong>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>';
    },
    error: function (title) {
      return '<div class="hshs-section-state hshs-error"><strong>' + (title || 'Could not load this section') + '</strong><button type="button" class="hshs-retry-pill" data-hshs-retry>Retry</button></div>';
    }
  };

  // Boot failures are rendered by the bootstrap/navigation error handlers, never by elapsed time.

    function cardState(card, state, opts) {
    if (!card) return;
    card.setAttribute('data-hshs-state', state);
    card.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    card.classList.toggle('hshs-card-loading', state === 'loading');
    card.classList.toggle('hshs-card-error', state === 'error');
    var placeholder = card.querySelector(':scope > .hshs-card-skeleton');
    if (state === 'loading') {
      if (!placeholder) card.insertAdjacentHTML('afterbegin', (opts && opts.skeleton) || '<div class="hshs-card-skeleton" role="status" aria-label="Loading"><span></span></div>');
      return;
    }
    if (placeholder) placeholder.remove();
    if (state === 'error' && opts && opts.error) card.insertAdjacentHTML('beforeend', opts.error);
  }

  function mediaHost(media) {
    if (!media || !media.closest) return null;
    var known = media.closest('.hshs-slot-card__media, .home-feature-media, .home-trend-thumb, .vibe-feat, .vibe-row .shot, .photo-card, .photo-media, .photo-image-wrap, .memories-media, .events-card-cover, .sp-feature-media, .sp-card-media, .sp-hof-photo, .media-frame, figure');
    if (known) return known;
    var parent = media.parentElement;
    if (!parent) return null;
    var otherContent = Array.from(parent.children).some(function (child) {
      return child !== media && child.tagName !== 'SOURCE';
    });
    return otherContent ? null : parent;
  }

  function trackMedia(media) {
    if (!media || !media.dataset || media.dataset.hshsMediaTracked === '1') return;
    if (media.tagName === 'IMG' && !media.getAttribute('src') && !media.getAttribute('srcset')) return;
    var host = mediaHost(media);
    if (!host) return;
    media.dataset.hshsMediaTracked = '1';
    host.classList.add('hshs-media-loading');
    host.setAttribute('data-hshs-media-state', 'loading');
    host.setAttribute('aria-busy', 'true');
    function finish(state) {
      if (!host) return;
      host.classList.remove('hshs-media-loading', 'is-loading');
      host.classList.toggle('hshs-media-error', state === 'error');
      host.classList.toggle('is-loaded', state === 'success');
      host.classList.toggle('is-error', state === 'error');
      if (host.classList.contains('shot') && host.parentElement) {
        host.parentElement.classList.toggle('is-loaded', state === 'success');
        host.parentElement.classList.toggle('is-loading', state === 'loading');
      }
      host.setAttribute('data-hshs-media-state', state);
      host.setAttribute('aria-busy', 'false');
      media.removeEventListener('load', onLoad);
      media.removeEventListener('error', onError);
      media.removeEventListener('loadeddata', onLoad);
    }
    function onLoad() { finish('success'); }
    function onError() { finish('error'); }
    media.addEventListener('load', onLoad, { once: true });
    media.addEventListener('error', onError, { once: true });
    if (media.tagName === 'VIDEO') media.addEventListener('loadeddata', onLoad, { once: true });
    if (media.tagName === 'IMG' && media.complete) finish(media.naturalWidth ? 'success' : 'error');
    else if (media.tagName === 'VIDEO' && media.error) finish('error');
    else if (media.tagName === 'VIDEO' && media.readyState >= 2) finish('success');
  }

  function trackMediaTree(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches && root.matches('img,video')) trackMedia(root);
    root.querySelectorAll('img,video').forEach(trackMedia);
  }

  function observeMedia(root) {
    if (!root) return;
    trackMediaTree(root);
    if (root.__hshsMediaObserver || typeof MutationObserver === 'undefined') return;
    var observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) trackMediaTree(node);
        });
      });
    });
    observer.observe(root, { childList: true, subtree: true });
    root.__hshsMediaObserver = observer;
  }

global.HshsPaint = { now: paintNow, section: section, markup: markup, media: trackMedia, observeMedia: observeMedia, card: cardState };
})(typeof window !== 'undefined' ? window : this);
