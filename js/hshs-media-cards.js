/* HSHS World media helpers. No external dependencies. */
(function (g) {
  'use strict';
  if (g.HshsMediaCards) return;

  var posterCache = new Map();
  var viewedFallback = new Set();
  var reducedMotion = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var captureQueue = [];
  var captureActive = 0;
  var MAX_CAPTURE = 2;

  function dataSaver() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return !!(c && (c.saveData || /^(2g|3g)$/i.test(c.effectiveType || '')));
  }
  function isReducedMotion() { return reducedMotion; }
  function hasViewed(id) {
    try { return sessionStorage.getItem('hshs-view-' + id) === '1'; }
    catch (_) { return viewedFallback.has(String(id)); }
  }
  function markViewed(id) {
    viewedFallback.add(String(id));
    try { sessionStorage.setItem('hshs-view-' + id, '1'); } catch (_) {}
  }
  async function incrementViews(id) {
    if (!id || hasViewed(id)) return false;
    var sb = g.supabase;
    if (!sb || typeof sb.rpc !== 'function') return false;
    try {
      var result = await sb.rpc('increment_video_views', { video_id: id });
      if (result && result.error) throw result.error;
      markViewed(id);
      return true;
    } catch (e) {
      console.warn('[HSHS media] View count was not saved:', e && e.message);
      return false;
    }
  }

  function runCaptureJob(job) {
    var url = job.url, cb = job.cb, videoId = job.videoId;
    if (!url) { cb('', { duration: 0, reason: 'load-error' }); pumpCapture(); return; }
    if (dataSaver()) { cb('', { duration: 0, reason: 'datasaver' }); pumpCapture(); return; }
    var key = String(videoId || url);
    if (posterCache.has(key)) {
      var cached = posterCache.get(key);
      cb(cached.dataUrl || '', { duration: cached.duration || 0, reason: '' });
      pumpCapture();
      return;
    }
    var video = document.createElement('video');
    var done = false;
    var timeout = setTimeout(function () { finish('', 0, 'seek-error'); }, 10000);
    function finish(value, duration, reason) {
      if (done) return; done = true;
      clearTimeout(timeout);
      if (value) posterCache.set(key, { dataUrl: value, duration: duration || 0 });
      try { video.pause(); video.removeAttribute('src'); video.load(); } catch (_) {}
      cb(value || '', { duration: duration || 0, reason: reason || (value ? '' : 'seek-error') });
      pumpCapture();
    }
    video.muted = true; video.playsInline = true; video.preload = 'metadata';
    video.crossOrigin = 'anonymous';
    video.addEventListener('loadedmetadata', function () {
      var seek = Math.min(1, Math.max(0, (video.duration || 2) / 2));
      try { video.currentTime = seek; } catch (_) { finish('', video.duration || 0, 'seek-error'); }
    }, { once: true });
    video.addEventListener('seeked', function () {
      try {
        var scale = Math.min(1, 640 / (video.videoWidth || 640));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((video.videoWidth || 320) * scale));
        canvas.height = Math.max(1, Math.round((video.videoHeight || 180) * scale));
        var ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        finish(canvas.toDataURL('image/jpeg', 0.8), video.duration || 0, '');
      } catch (_) { finish('', video.duration || 0, 'seek-error'); }
    }, { once: true });
    video.addEventListener('error', function () { finish('', 0, 'load-error'); }, { once: true });
    video.src = url;
    video.load();
  }
  function pumpCapture() {
    captureActive = Math.max(0, captureActive - 1);
    while (captureActive < MAX_CAPTURE && captureQueue.length) {
      var job = captureQueue.shift();
      captureActive += 1;
      runCaptureJob(job);
    }
  }
  function capturePoster(url, cb, videoId) {
    captureQueue.push({ url: url, cb: cb || function () {}, videoId: videoId });
    if (captureActive < MAX_CAPTURE) {
      var job = captureQueue.shift();
      captureActive += 1;
      runCaptureJob(job);
    }
  }
  function captureWhenVisible(el, url, cb, videoId) {
    if (!el || !g.IntersectionObserver) {
      capturePoster(url, cb, videoId);
      return;
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        capturePoster(url, cb, videoId);
      });
    }, { rootMargin: '300px' });
    obs.observe(el);
  }

  function keyedPhotoUpdate(grid, list, createCard) {
    if (!grid) return;
    var existing = new Map();
    Array.from(grid.children).forEach(function (node) {
      var id = node.getAttribute('data-photo-id');
      if (id) existing.set(id, node);
    });
    var keep = new Set();
    var cursor = grid.firstElementChild;
    list.forEach(function (photo) {
      var id = String(photo.id || photo.mediaKey || photo.media_key || '');
      keep.add(id);
      var node = existing.get(id) || createCard(photo);
      if (!node) return;
      if (node !== cursor) grid.insertBefore(node, cursor);
      cursor = node.nextElementSibling;
    });
    Array.from(grid.children).forEach(function (node) {
      var id = node.getAttribute('data-photo-id');
      if (id && !keep.has(id)) node.remove();
    });
  }
  function formatNumber(value) {
    return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value) || 0);
  }
  function formatDuration(sec) {
    var n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) return '';
    n = Math.round(n);
    var h = Math.floor(n / 3600);
    var m = Math.floor((n % 3600) / 60);
    var s = n % 60;
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return m + ':' + String(s).padStart(2, '0');
  }
  function timeAgo(value) {
    var date = value ? new Date(value).getTime() : 0;
    if (!date || !Number.isFinite(date)) return 'recently';
    var sec = Math.max(0, (Date.now() - date) / 1000);
    if (sec < 60) return 'just now';
    if (sec < 3600) return Math.floor(sec / 60) + 'm';
    if (sec < 86400) return Math.floor(sec / 3600) + 'h';
    if (sec < 604800) return Math.floor(sec / 86400) + 'd';
    if (sec < 1814400) return Math.floor(sec / 604800) + 'w';
    return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(new Date(date));
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  function hueFromString(str) {
    var s = String(str || '');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 360;
  }
  function safeAvatarUrl(url) {
    var u = String(url || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    return '';
  }
  function avatarHtml(name, url) {
    var safe = safeAvatarUrl(url);
    var label = initials(name) || '?';
    var hue = hueFromString(name || label);
    if (safe) {
      return '<img class="card-avatar" src="' + escapeHtml(safe) + '" alt="" width="22" height="22" loading="lazy" decoding="async" data-avatar-fallback="' + escapeHtml(label) + '" style="--avatar-hue:' + hue + '">';
    }
    return '<span class="card-avatar" style="--avatar-hue:' + hue + '" aria-hidden="true">' + escapeHtml(label) + '</span>';
  }

  g.HshsMediaCards = {
    capturePoster: capturePoster,
    captureWhenVisible: captureWhenVisible,
    incrementViews: incrementViews,
    hasViewed: hasViewed,
    keyedPhotoUpdate: keyedPhotoUpdate,
    dataSaver: dataSaver,
    isReducedMotion: isReducedMotion,
    formatNumber: formatNumber,
    formatDuration: formatDuration,
    timeAgo: timeAgo,
    escapeHtml: escapeHtml,
    initials: initials,
    hueFromString: hueFromString,
    avatarHtml: avatarHtml
  };
})(typeof window !== 'undefined' ? window : this);
