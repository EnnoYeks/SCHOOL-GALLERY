(function (global) {
  'use strict';
  if (global.__hshsHomePageModule) return;
  global.__hshsHomePageModule = true;

  var lastGood = null;
  var renderToken = 0;

  function isPage() {
    if (window.HshsPaths) return HshsPaths.key() === 'home';
    var file = (location.pathname.split('/').pop() || '').toLowerCase();
    return file === 'index.html' || file === '' || file === 'index';
  }

  function loadOnce(src, id) {
    return new Promise(function (resolve, reject) {
      var timeout = setTimeout(resolve, 6000);
      var existing = id && document.getElementById(id);
      if (existing) { if (existing.sheet) return resolve(); existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', function () { reject(new Error('Failed to load ' + src)); }, { once: true }); return; }
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = src;
      if (id) link.id = id;
      link.onload = resolve;
      link.onerror = function () { reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(link);
    });
  }

  function loadScriptOnce(src, id) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      function done() { if (settled) return; settled = true; clearTimeout(timeout); resolve(); }
      function fail(err) { if (settled) return; settled = true; clearTimeout(timeout); reject(err); }
      var timeout = setTimeout(done, 2500);
      var existing = id && document.getElementById(id);
      if (existing) {
        if (existing.dataset && existing.dataset.hshsLoadState === 'loaded') return done();
        if (existing.dataset && existing.dataset.hshsLoadState === 'error') return fail(new Error('Failed to load ' + src));
        if (id === 'hshs-media-cards' && global.HshsMediaCards) return done();
        existing.addEventListener('load', done, { once: true });
        existing.addEventListener('error', function () { fail(new Error('Failed to load ' + src)); }, { once: true });
        return;
      }
      var script = document.createElement('script');
      script.src = src;
      script.async = false;
      if (id) script.id = id;
      script.onload = function () { if (script.dataset) script.dataset.hshsLoadState = 'loaded'; done(); };
      script.onerror = function () { if (script.dataset) script.dataset.hshsLoadState = 'error'; fail(new Error('Failed to load ' + src)); };
      document.head.appendChild(script);
    });
  }

    function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function formatCount(value) {
    var n = Number(value || 0);
    return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '') + 'k' : String(n);
  }

  function mediaOf(post) {
    if (!post) return '';
    if (global.HshsStorage && typeof global.HshsStorage.mediaUrl === 'function') {
      var fromStore = global.HshsStorage.mediaUrl(post);
      if (fromStore) return fromStore;
    }
    var direct = post.image || post.imageUrl || post.image_url || post.thumbnailUrl || post.thumbnail_url || post.videoUrl || post.video_url || '';
    if (/^(blob:|data:)/i.test(String(direct || ''))) return '';
    if (direct && /^https?:\/\//i.test(direct)) return direct;
    if (direct && /^\/?assets\//i.test(direct)) return direct;
    var key = post.mediaKey || post.media_key || '';
    var provider = post.mediaProvider || post.media_provider;
    if (key && (!provider || provider === 'cloudflare-r2') && global.HshsStorage && typeof global.HshsStorage.publicUrl === 'function') return global.HshsStorage.publicUrl(key);
    return '';
  }

  function safeTitle(post) {
    if (!post) return '';
    var title = String(post.title || '').trim();
    if (!title || /^(campus moment|hshs moment|campus photo|campus video)$/i.test(title)) return '';
    return title;
  }

  function isVideoPost(post) {
    return String(post && post.type || '').toLowerCase().indexOf('video') !== -1 ||
      !!(post && (post.videoUrl || post.video_url));
  }

  function posterOf(post) {
    if (!post) return '';
    return post.thumbnailUrl || post.thumbnail_url || post.thumbnail ||
      post.posterUrl || post.poster_url || (isVideoPost(post) ? '' : mediaOf(post)) || '';
  }

  function imageLoads(url) {
    return new Promise(function (resolve) {
      if (!url) { resolve(false); return; }
      var img = new Image();
      var done = false;
      function finish(ok) { if (done) return; done = true; resolve(!!ok); }
      img.onload = function () { finish(true); };
      img.onerror = function () { finish(false); };
      img.src = url;
    });
  }

  function postCard(post, index) {
    var isVideo = isVideoPost(post);
    var image = post.__hshsPreview || posterOf(post);
    var title = safeTitle(post);
    var likes = post.likes == null ? '' : formatCount(post.likes) + ' likes';
    var views = post.views == null ? '' : formatCount(post.views) + ' views';
    var counts = [likes, views].filter(Boolean).join(' · ');
    var viewerUid = global.hshsAuthUser && global.hshsAuthUser.uid;
    var ownerId = String(post.authorId || post.author_id || '');
    var report = viewerUid && ownerId && viewerUid !== ownerId && post.id
      ? '<button type="button" class="home-report-action" data-hshs-report="1" data-report-table="' + esc(post._table || (isVideo ? 'videos' : 'posts')) + '" data-report-id="' + esc(post.id) + '" data-report-author="' + esc(ownerId) + '">Report</button>'
      : '';
    return '<article class="home-feature-card is-alive" data-id="' + esc(post.id || '') + '">' +
      '<div class="home-feature-media" role="img" aria-label="' + esc(title || (isVideo ? 'Video' : 'Photo')) +
      '" style="background-image:url(\'' + esc(image) + '\');animation-delay:' + ((index || 0) * 1.2) + 's"></div>' +
      '<div class="home-feature-overlay"></div><div class="home-feature-body">' +(title ? '<h3>' + esc(title) + '</h3>' : '') +
      (counts ? '<div class="home-feature-meta">' + esc(counts) + '</div>' : '') + report + '</div></article>';
  }

  function trendCard(post, rank) {
    if (!post) return '<div class="home-empty"><i class="fas fa-fire"></i><strong>No trending yet</strong></div>';
    var thumb = mediaOf(post);
    return '<a class="home-trend-item" href="/trending/"><span class="home-trend-thumb"' +
      (thumb ? ' style="background-image:url(\'' + esc(thumb) + '\')"' : '') +
      '></span><span class="home-trend-copy"><small>#' + rank + ' trending</small><strong>' +
      esc(safeTitle(post) || '') + '</strong><em>' + formatCount(post.likes) + ' likes</em></span></a>';
  }

  function safeEventCover(url) {
    var s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^\/(?!\/)/.test(s)) return s;
    return '';
  }

  function parseHomeEventMeta(rawDesc) {
    var lines = String(rawDesc || '').replace(/\r\n/g, '\n').split('\n');
    var meta = { time: '', category: '', body: '' };
    var body = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var tm = line.match(/^\s*Time:\s*(.+?)\s*$/i);
      if (tm) { meta.time = tm[1].slice(0, 40); continue; }
      var cm = line.match(/^\s*Category:\s*(.+?)\s*$/i);
      if (cm) { meta.category = cm[1].slice(0, 40); continue; }
      if (/^\s*Audience:\s*/i.test(line)) continue;
      body.push(line);
    }
    meta.body = body.join(' ').replace(/\s+/g, ' ').trim();
    return meta;
  }

  function eventCard(ev) {
    if (!ev) return '<div class="home-empty"><i class="fas fa-calendar-days"></i><strong>No events yet</strong></div>';
    var rawDate = ev.date || ev.starts_at || ev.startsAt || ev.start_date || ev.startDate || '';
    var d = null;
    if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
      var parts = rawDate.trim().split('-');
      d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    } else if (rawDate) {
      d = new Date(rawDate);
    }
    if (!d || isNaN(d)) d = new Date();
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var diff = Math.round((target - today) / 86400000);
    var badge = diff === 0 ? 'Today' : (diff === 1 ? 'Tomorrow' : (diff > 1 && diff <= 14 ? 'In ' + diff + ' days' : ''));
    var cover = safeEventCover(ev.cover_url || ev.coverUrl || ev.image_url || ev.imageUrl || '');
    var meta = parseHomeEventMeta(ev.description);
    var subBits = [];
    if (meta.time) subBits.push(meta.time);
    if (ev.location) subBits.push(ev.location);
    var subtitle = subBits.join(' · ') || meta.body || '';
    var href = ev.id ? '/events/?id=' + encodeURIComponent(String(ev.id)) : '/events/';
    var tagsHtml = '';
    if (meta.category || badge) {
      tagsHtml = '<div class="home-event-tags">' +
        (meta.category ? '<span class="home-event-tag">' + esc(meta.category) + '</span>' : '') +
        (badge ? '<span class="home-event-badge' + (diff === 0 ? ' is-today' : '') + '">' + esc(badge) + '</span>' : '') +
      '</div>';
    }
    return '<a class="home-event-card' + (cover ? ' has-cover' : '') + '" href="' + esc(href) + '">' +
      (cover ? '<div class="home-event-cover"><img src="' + esc(cover) + '" alt="" loading="lazy"></div>' : '') +
      '<div class="home-event-row">' +
        '<div class="home-event-date"><small>' + esc(d.toLocaleString('en-US', { month: 'short' })) + '</small><strong>' + esc(String(d.getDate())) + '</strong></div>' +
        '<div class="home-event-copy">' + tagsHtml + '<h3>' + esc(ev.title || ev.name || 'School event') + '</h3>' +
          (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') +
        '</div>' +
      '</div></a>';
  }

  function postsFromStore(store) {
    var posts = [];
    try {
      if (store && typeof store.listPosts === 'function') posts = store.listPosts() || [];
      else if (store && typeof store.getState === 'function') posts = store.getState().posts || [];
    } catch (e) {}
    return posts.filter(function (p) { return p && p.id && (mediaOf(p) || p.description); });
  }

  async function loadReal() {
    var db = global.db;
    var posts = [];
    var stats = { totalPhotos: 0, totalVideos: 0, totalStudents: null, totalLikes: 0 };
    var dbError = null;
    if (db) {
      try {
        var lists = await Promise.all([
          db.getFeatured ? db.getFeatured(6) : [],
          db.getPosts ? db.getPosts(12) : [],
          db.getPhotos ? db.getPhotos(12) : [],
          db.getVideos ? db.getVideos(8) : []
        ]);
        posts = (lists[0] || []).map(function (p) { p._table = p._table || (p.type === 'video' ? 'videos' : 'posts'); return p; }).concat(
          (lists[1] || []).map(function (p) { p._table = 'posts'; return p; }),
          (lists[2] || []).map(function (p) { p.type = p.type || 'photo'; p._table = 'photos'; return p; }),
          (lists[3] || []).map(function (p) { p.type = 'video'; p._table = 'videos'; return p; })
        );
        if (db.getAnalytics) {
          var a = await db.getAnalytics();
          stats.totalPhotos = Number(a && a.totalPhotos) || 0;
          stats.totalVideos = Number(a && a.totalVideos) || 0;
        }
      } catch (e) {
        dbError = e;
        console.error('[HSHS] Home loadReal failed:', e && e.message || e);
      }
    }
    if (!posts.length && !dbError) posts = postsFromStore(global.HshsStore);
    if (!posts.length && !dbError && global.HshsStorage && typeof global.HshsStorage.list === 'function') {
      try { posts = await global.HshsStorage.list({ limit: 24 }) || []; } catch (e) {}
    }
    var seen = {};
    posts = posts.filter(function (p) {
      var url = mediaOf(p);
      var key = url || p.mediaKey || p.media_key || p.id || ((p.title || '') + '|' + (p.createdAt || p.created_at || ''));
      if (!key || seen[key]) return false;
      seen[key] = true;
      if (url) {
        if (isVideoPost(p)) {
          p.videoUrl = p.videoUrl || p.video_url || url;
        } else {
          p.image = p.image || url;
          p.imageUrl = p.imageUrl || url;
          p.thumbnailUrl = p.thumbnailUrl || url;
        }
      }
      return !!(url || p.description);
    });
    if (!stats.totalPhotos) stats.totalPhotos = posts.filter(function (p) { return p.type !== 'video'; }).length;
    if (!stats.totalVideos) stats.totalVideos = posts.filter(function (p) { return p.type === 'video'; }).length;
    stats.totalLikes = posts.reduce(function (sum, p) { return sum + (Number(p.likes) || 0); }, 0);
    return { posts: posts, stats: stats, error: dbError };
  }

  function withMedia(list) {
    return (list || []).filter(function (p) { return !!(posterOf(p) || mediaOf(p)); });
  }

  function previewReady(post) {
    var poster = posterOf(post);
    if (poster) return imageLoads(poster).then(function (ok) {
      if (ok) post.__hshsPreview = poster;
      return ok ? post : null;
    });
    var videoUrl = post.videoUrl || post.video_url || (isVideoPost(post) ? mediaOf(post) : '');
    if (!videoUrl || !global.HshsMediaCards || typeof global.HshsMediaCards.capturePoster !== 'function') {
      return Promise.resolve(null);
    }
    return new Promise(function (resolve) {
      global.HshsMediaCards.capturePoster(videoUrl, function (captured) {
        if (!captured) { resolve(null); return; }
        imageLoads(captured).then(function (ok) {
          if (ok) post.__hshsPreview = captured;
          resolve(ok ? post : null);
        });
      }, post.id);
    });
  }

  function heroWorkerBase() {
    var sign = global.CONFIG && global.CONFIG.r2 && global.CONFIG.r2.signUrl || '';
    return String(sign).replace(/\/sign\/?$/i, '').replace(/\/$/, '');
  }

  async function applyCustomHero() {
    var base = heroWorkerBase();
    if (!base) return;
    try {
      var response = await fetch(base + '/home/hero', { cache: 'no-store' });
      if (!response.ok) return;
      var payload = await response.json();
      var slides = Array.isArray(payload && payload.slides) ? payload.slides.filter(function (slide) {
        return slide && slide.enabled === true && /^https:\/\/pub-cf880c90c5ff4ca697baac59284a6024\.r2\.dev\/[a-zA-Z0-9._/-]+$/i.test(String(slide.url || '')) && !String(slide.url || '').includes('..');
      }).slice(0, 8) : [];
      if (!slides.length) return;
      var hero = document.querySelector('.vibe-hero-photos');
      if (!hero) return;
      var spans = hero.querySelectorAll('span');
      if (!spans.length) {
        for (var layer = 0; layer < 4; layer++) {
          var span = document.createElement('span');
          span.setAttribute('data-custom-hero-layer', String(layer));
          hero.appendChild(span);
        }
        spans = hero.querySelectorAll('span[data-custom-hero-layer]');
      }
      slides.sort(function (a, b) { return Number(a.order || 0) - Number(b.order || 0); });
      for (var i = 0; i < spans.length; i++) {
        var slide = slides[i % slides.length];
        spans[i].style.backgroundImage = "url('" + slide.url.replace(/'/g, '%27') + "')";
        spans[i].classList.add('is-custom-hero');
      }
    } catch (error) {
      console.warn('[HSHS] Custom Hero unavailable; using default:', error && error.message || error);
    }
  }

  function animateHeroPhotos(posts) {
    var spans = document.querySelectorAll('.vibe-hero-photos span');
    if (!spans.length) return;
    var urls = withMedia(posts).map(mediaOf).filter(Boolean);
    var seen = {};
    urls = urls.filter(function (u) {
      if (seen[u]) return false;
      seen[u] = 1;
      return /^https?:\/\//i.test(u) && u.indexOf('data:') !== 0;
    }).slice(0, 4);
    if (!urls.length) return;
    for (var i = 0; i < spans.length; i++) {
      var url = urls[i % urls.length];
      spans[i].style.backgroundImage = "url('" + url.replace(/'/g, '%27') + "')";
      spans[i].classList.add('is-campus');
    }
  }

  function paintLoaded(loaded) {
    var posts = loaded.posts;
    var stats = loaded.stats;
    if (stats) paintStats(stats);
    var featured = withMedia(posts).slice(0, 6);
    animateHeroPhotos(featured);
    var grid = document.getElementById('featuredGrid');
    if (grid && featured.length) {
      grid.innerHTML = featured.map(function (p, i) { return postCard(p, i); }).join('');
    }
    var trending = posts.slice().sort(function (a, b) { return (b.likes || 0) - (a.likes || 0); }).slice(0, 2);
    var trendA = document.getElementById('homeTrendA');
    var trendB = document.getElementById('homeTrendB');
    if (trendA && trending[0]) trendA.innerHTML = trendCard(trending[0], 1);
    if (trendB && trending[1]) trendB.innerHTML = trendCard(trending[1], 2);
  }

  function showEmpty(grid) {
    calmFeatured(grid);
  }

  function lastStats() {
    try { return JSON.parse(sessionStorage.getItem('hshs.stats.v1') || 'null'); } catch (e) { return null; }
  }

  function rememberStats(stats) {
    try {
      var prev = lastStats() || {};
      var next = {};
      ['totalPhotos', 'totalVideos', 'totalStudents', 'totalLikes'].forEach(function (id) {
        next[id] = stats[id] == null ? (prev[id] == null ? null : prev[id]) : Number(stats[id]);
      });
      sessionStorage.setItem('hshs.stats.v1', JSON.stringify(next));
    } catch (e) {}
  }

  async function loadHomeStats() {
    var stats = { totalPhotos: null, totalVideos: null, totalStudents: null, totalLikes: null };
    try {
      var db = global.db;
      if (!db) throw new Error('School data store is unavailable');
      if (typeof db.getAnalytics === 'function') {
        var result = await db.getAnalytics();
        if (result && result.ok !== false) {
          stats.totalPhotos = result.totalPhotos == null ? null : Number(result.totalPhotos);
          stats.totalVideos = result.totalVideos == null ? null : Number(result.totalVideos);
          stats.totalStudents = result.totalStudents == null ? null : Number(result.totalStudents);
          stats.totalLikes = result.totalLikes == null ? null : Number(result.totalLikes);
        }
      }
    } catch (error) {
      console.warn('[HSHS] Home analytics unavailable:', error && error.message || error);
      stats.error = true;
    }
    return stats;
  }

  function paintStats(stats) {
    var last = lastStats() || {};
    var remembered = {};
    ['totalPhotos', 'totalVideos', 'totalStudents', 'totalLikes'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var value = stats && stats[id];
      if (value == null && last[id] != null) value = last[id];
      if (value == null) {
        el.classList.remove('is-stat-loading');
        el.classList.add('is-stat-unavailable');
        el.removeAttribute('aria-busy');
        el.removeAttribute('data-count');
        el.textContent = '0';
        remembered[id] = 0;
        return;
      }
      el.classList.remove('is-stat-unavailable');
      el.classList.remove('is-stat-loading');
      el.removeAttribute('aria-busy');
      el.setAttribute('data-count', String(Number(value) || 0));
      el.textContent = formatCount(Number(value) || 0);
      remembered[id] = Number(value) || 0;
    });
    rememberStats(remembered);
    animateCounts();
  }

  function featuredHasCards(grid) {
    return !!(grid && grid.querySelector('.home-feature-card'));
  }

  function revealFeaturedSection(grid) {
    if (!grid) return;
    grid.hidden = false;
    if (grid.style && typeof grid.style.removeProperty === 'function') grid.style.removeProperty('aspect-ratio');
    var section = grid.closest && grid.closest('[data-media-slot-section]');
    if (section) section.hidden = false;
  }

  function calmFeatured(grid) {
    if (!grid) return;
    revealFeaturedSection(grid);
    grid.removeAttribute('aria-busy');
    grid.setAttribute('data-hshs-state', 'empty');
    grid.innerHTML = '<div class="home-empty home-feature-empty"><i class="fas fa-image" aria-hidden="true"></i><strong>No moments shared yet — be the first to post for HSHS</strong><button type="button" class="hshs-retry-pill" data-open-studio>+ Share a moment</button></div>';
    var shareBtn = grid.querySelector('[data-open-studio]');
    if (shareBtn) shareBtn.addEventListener('click', function () {
      location.assign('/upload?from=gallery');
    });
  }

  function calmTrend(el) {
    if (!el) return;
    el.hidden = false;
    el.removeAttribute('aria-busy');
    el.setAttribute('data-hshs-state', 'empty');
    el.innerHTML = '<div class="home-empty home-trend-empty"><i class="fas fa-fire" aria-hidden="true"></i><strong>Nothing trending yet</strong><p>Campus highlights will appear here as posts come in.</p></div>';
  }

  function calmTrendsEmpty() {
    var trendLeft = document.getElementById('homeTrendA');
    var trendRight = document.getElementById('homeTrendB');
    if (trendLeft && !trendLeft.querySelector('.home-trend-item')) calmTrend(trendLeft);
    if (trendRight && !trendRight.querySelector('.home-trend-item')) {
      trendRight.removeAttribute('aria-busy');
      trendRight.innerHTML = '';
      trendRight.hidden = true;
    }
    var split = trendLeft && trendLeft.parentElement;
    if (split && trendRight && trendRight.hidden) split.style.gridTemplateColumns = '1fr';
  }

  function calmEventsEmpty() {
    var eventA = document.getElementById('homeEventA');
    var eventB = document.getElementById('homeEventB');
    if (eventA && !eventA.querySelector('.home-event-card')) {
      eventA.removeAttribute('aria-busy');
      eventA.setAttribute('data-hshs-state', 'empty');
      eventA.innerHTML = '<div class="home-empty"><i class="fas fa-calendar-days" aria-hidden="true"></i><strong>No upcoming events</strong><p>Check the Events page for school updates.</p></div>';
    }
    if (eventB && !eventB.querySelector('.home-event-card')) {
      eventB.removeAttribute('aria-busy');
      eventB.innerHTML = '';
      eventB.hidden = true;
    }
  }

  async function loadUpcomingEvents() {
    var db = global.db;
    if (!db) throw new Error('School data store is unavailable');
    try {
      if (typeof db.getUpcomingEvents === 'function') return await db.getUpcomingEvents(2) || [];
      if (typeof db.getEvents === 'function') {
        var all = await db.getEvents(60) || [];
        var today = new Date(); today.setHours(0, 0, 0, 0);
        return all.filter(function (ev) {
          var raw = ev && (ev.date || ev.starts_at || ev.startsAt || ev.start_date);
          if (!raw) return false;
          var d = /^\d{4}-\d{2}-\d{2}$/.test(String(raw)) ? new Date(raw + 'T00:00:00') : new Date(raw);
          return !isNaN(d) && d >= today;
        }).sort(function (a, b) { return new Date(a.date || a.starts_at || a.startsAt) - new Date(b.date || b.starts_at || b.startsAt); }).slice(0, 2);
      }
    } catch (error) {
      console.warn('[HSHS] Upcoming events unavailable:', error && error.message || error);
      throw error;
    }
    return [];
  }

  function showHomeError(retry) {
    if (document.getElementById('homeErrorBanner')) return;
    var page = document.querySelector('main.home-page');
    if (!page) return;
    var banner = document.createElement('div');
    banner.id = 'homeErrorBanner';
    banner.className = 'home-load-error';
    banner.setAttribute('role', 'alert');
    banner.innerHTML = '<strong>Could not load HSHS World</strong><button type="button" class="hshs-retry-pill">Retry</button>';
    banner.setAttribute('id', 'homeErrorBanner');
    // locked copy: id="homeErrorBanner"
    var hero = page.querySelector('.vibe-hero');
    if (hero && hero.parentNode === page) page.insertBefore(banner, hero.nextSibling);
    else page.insertBefore(banner, page.firstChild);
    var button = banner.querySelector('button');
    if (button) button.addEventListener('click', function () {
      location.reload();
    });
  }

  function homeErrorRetry() {
    var existing = document.getElementById('homeErrorBanner');
    if (existing) existing.remove();
    renderData();
  }

  function sectionError(host, message, retry) {
    if (!host) return;
    host.setAttribute('data-hshs-state', 'error');
    host.removeAttribute('aria-busy');
    host.innerHTML = '<div class="home-empty home-load-error"><strong>' + esc(message || 'Could not load this section') + '</strong><button type="button" class="hshs-retry-pill" data-hshs-section-retry>Retry</button></div>';
    var button = host.querySelector('[data-hshs-section-retry]');
    if (button && retry) button.addEventListener('click', retry, { once: true });
  }

  function renderEvents(upcoming) {
    var eventA = document.getElementById('homeEventA');
    var eventB = document.getElementById('homeEventB');
    upcoming = Array.isArray(upcoming) ? upcoming : [];
    if (eventA) {
      eventA.removeAttribute('aria-busy');
      eventA.setAttribute('data-hshs-state', 'success');
      eventA.innerHTML = upcoming.length ? eventCard(upcoming[0]) : '<div class="home-empty"><i class="fas fa-calendar-days"></i><strong>No upcoming events</strong><p>Check the Events page for school updates.</p></div>';
    }
    if (eventB) {
      eventB.hidden = !upcoming[1];
      eventB.removeAttribute('aria-busy');
      eventB.setAttribute('data-hshs-state', 'success');
      eventB.innerHTML = upcoming[1] ? eventCard(upcoming[1]) : '';
    }
  }

  function renderFeaturedFallback(token, grid) {
    return loadReal().then(function (loaded) {
      if (token !== renderToken) return;
      if (loaded.posts && loaded.posts.length) {
        var featured = withMedia(loaded.posts).slice(0, 6);
        if (featured.length && grid) {
          revealFeaturedSection(grid);
          grid.innerHTML = featured.map(function (p, i) { return postCard(p, i); }).join('');
          grid.removeAttribute('aria-busy');
          grid.setAttribute('data-hshs-state', 'success');
          animateHeroPhotos(featured);
        } else if (grid) calmFeatured(grid);
        var trending = loaded.posts.slice().sort(function (a, b) { return (b.likes || 0) - (a.likes || 0); }).slice(0, 2);
        var trendLeft = document.getElementById('homeTrendA');
        var trendRight = document.getElementById('homeTrendB');
        if (trendLeft) {
          trendLeft.removeAttribute('aria-busy');
          trendLeft.hidden = false;
          trendLeft.innerHTML = trending[0] ? trendCard(trending[0], 1) : '<div class="home-empty"><i class="fas fa-fire" aria-hidden="true"></i><strong>Nothing trending yet</strong></div>';
        }
        if (trendRight) {
          trendRight.removeAttribute('aria-busy');
          trendRight.hidden = !trending[1];
          trendRight.innerHTML = trending[1] ? trendCard(trending[1], 2) : '';
          var splitEl = trendLeft && trendLeft.parentElement;
          if (splitEl) splitEl.style.gridTemplateColumns = trending[1] ? '' : '1fr';
        }
        return;
      }
      if (grid) {
        if (loaded.error) {
          if (!featuredHasCards(grid)) {
            grid.removeAttribute('aria-busy');
            calmFeatured(grid);
          }
          showHomeError(homeErrorRetry);
        } else calmFeatured(grid);
      }
      calmTrendsEmpty();
    }).catch(function (error) {
      if (token !== renderToken || !grid) return;
      if (!featuredHasCards(grid)) {
        grid.removeAttribute('aria-busy');
        calmFeatured(grid);
      }
      calmTrendsEmpty();
      showHomeError(homeErrorRetry);
      console.warn('[HSHS] Featured content failed:', error && error.message || error);
    });
  }

  function renderData() {
    var token = ++renderToken;
    var containers = {
      home_hero: document.querySelector('.vibe-hero-photos'),
      home_featured: document.getElementById('featuredGrid'),
      home_trending_left: document.getElementById('homeTrendA'),
      home_trending_right: document.getElementById('homeTrendB')
    };
    var grid = containers.home_featured;

    // Each region settles independently. A slow events request cannot hold back featured cards or stats.
    import('/js/media-slots.js?v=261223feat1').then(function (mediaSlots) {
      return mediaSlots.loadSlots(Object.keys(containers), containers, { skeletonCount: 3 });
    }).then(function () {
      if (token !== renderToken || featuredHasCards(grid)) return;
      return renderFeaturedFallback(token, grid);
    }).catch(function (error) {
      if (token !== renderToken) return;
      if (grid && !featuredHasCards(grid)) {
        grid.removeAttribute('aria-busy');
        calmFeatured(grid);
      }
      calmTrendsEmpty();
      var hero = containers.home_hero;
      if (hero) {
        hero.querySelectorAll('.is-slot-loading').forEach(function (node) {
          node.classList.remove('is-slot-loading');
        });
        hero.setAttribute('aria-busy', 'false');
      }
      showHomeError(homeErrorRetry);
      console.warn('[HSHS] Featured media slots failed:', error && error.message || error);
    });

    loadHomeStats().then(function (stats) {
      if (token === renderToken) paintStats(stats || {});
    }).catch(function (error) {
      if (token !== renderToken) return;
      paintStats({ totalPhotos: null, totalVideos: null, totalStudents: null, totalLikes: null, error: true });
      showHomeError(homeErrorRetry);
      console.warn('[HSHS] Home stats failed:', error && error.message || error);
    });

    loadUpcomingEvents().then(function (upcoming) {
      if (token === renderToken) renderEvents(upcoming);
    }).catch(function (error) {
      if (token !== renderToken) return;
      calmEventsEmpty();
      showHomeError(homeErrorRetry);
      console.warn('[HSHS] Upcoming events failed:', error && error.message || error);
    });

    applyCustomHero();
  }

  function animateCounts() {
    var nodes = document.querySelectorAll('.home-stat strong[data-count]');
    if (!nodes.length) return;
    var started = false;
    function run() {
      if (started) return;
      started = true;
      nodes.forEach(function (el) {
        var target = Number(el.getAttribute('data-count') || 0);
        var start = performance.now();
        function tick(now) {
          var t = Math.min(1, (now - start) / 700);
          el.textContent = formatCount(Math.round(target * t));
          if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    }
    if (!('IntersectionObserver' in window)) { run(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) run(); });
    }, { threshold: 0.35 });
    var section = document.querySelector('.home-stats');
    if (section) io.observe(section);
    else run();
    // The observer (or the no-observer path above) controls animation start; no loading timer is used.
  }

  var homeMounting = false;
  async function mount() {
    if (!isPage() || !global.HshsRender || global.__hshsHomeMounted || homeMounting) return;
    homeMounting = true;
    try {
      if (global.HshsShell) global.HshsShell.ensureShell();
      var root = document.getElementById('hshs-page');
      if (!root) {
        root = document.createElement('div');
        root.id = 'hshs-page';
        document.body.appendChild(root);
      }
      document.documentElement.setAttribute('data-hshs-page', 'home');
      if (global.HshsPaint && typeof global.HshsPaint.now === 'function') global.HshsPaint.now();
      Promise.all([
        loadOnce('/css/home.css?v=261203ui2', 'hshs-home-css'),
        loadOnce('/css/hshs-home-polish.css?v=261225ev1', 'hshs-home-polish-css'),
        loadOnce('/css/hshs-vibe-home.css?v=261203ui2', 'hshs-vibe-home-css'),
        loadOnce('/css/hshs-glass.css?v=261223mc1', 'hshs-glass-css'),
        loadOnce('/css/hshs-media-cards.css?v=261225mc2', 'hshs-media-cards-css')
      ]).catch(function (error) { console.warn('[HSHS] Optional home styles did not all load:', error); });
      var tpl = global.HshsTemplates && global.HshsTemplates.home;
      if (!tpl) {
        showBootFallback();
        global.__hshsHomeMounted = true;
        if (typeof window.__hshsRevealPage === "function") window.__hshsRevealPage();
        document.dispatchEvent(new CustomEvent("hshs:page"));
        return;
      }
      if (!root.querySelector('.home-page, .vibe-home')) {
        if (global.HshsRender.mountHTML) global.HshsRender.mountHTML(root, tpl);
        else root.innerHTML = tpl;
      }
      var grid = document.getElementById('featuredGrid');
      if (grid && !grid.querySelector('.home-feature-card') && !grid.querySelector('.home-skeleton')) {
        grid.innerHTML = '<div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div>';
      }
      if (!global.HshsMediaCards) {
        await loadScriptOnce('/js/hshs-media-cards.js?v=261124mediafix1', 'hshs-media-cards');
      }
      renderData();
      global.__hshsHomeMounted = true;
      if (global.HshsRoute && global.HshsRoute.reveal) global.HshsRoute.reveal();
      else if (typeof window.__hshsRevealPage === 'function') window.__hshsRevealPage();
      document.dispatchEvent(new CustomEvent('hshs:page'));
    } finally {
      homeMounting = false;
    }
  }

  function showBootFallback() {
    if (global.__hshsHomeMounted) return;
    var root = document.getElementById('hshs-page');
    if (!root) {
      root = document.createElement('main');
      root.id = 'hshs-page';
      document.body.appendChild(root);
    }
    if (root.querySelector('.hshs-home-boot-fallback')) return;
    root.innerHTML = '<section class="hshs-home-boot-fallback" role="alert" aria-live="assertive"><div class="hshs-home-boot-mark" aria-hidden="true">H</div><h1>Home could not load</h1><p>Some of the home page components are unavailable. Check your connection and try again.</p><button type="button" id="hshsHomeBootRetry">Retry home</button></section>';
    var retry = document.getElementById('hshsHomeBootRetry');
    if (retry) retry.addEventListener('click', function () { location.reload(); });
    if (typeof window.__hshsRevealPage === 'function') window.__hshsRevealPage();
    else {
      document.documentElement.classList.remove('hshs-booting');
      document.documentElement.classList.add('hshs-ready');
    }
  }

  function boot() {
    function go() {
      if (!isPage()) return;
      var started = Date.now();
      var poll = setInterval(function () {
        if (!isPage()) { clearInterval(poll); return; }
        if (global.HshsRender) {
          clearInterval(poll);
          mount().catch(function (error) {
            console.error('[HSHS] Home setup failed:', error && error.message || error);
            var root = document.getElementById('hshs-page');
            if (root) sectionError(root, 'Home could not start', function () { location.reload(); });
          });
          return;
        }
        if (Date.now() - started >= 9000) {
          clearInterval(poll);
          showBootFallback();
        }
      }, 40);
    }
    if (global.HshsApp && typeof global.HshsApp.whenReady === 'function') global.HshsApp.whenReady(go);
    else if (global.HshsApp && global.HshsApp.isReady && global.HshsApp.isReady()) go();
    else document.addEventListener('hshs:foundation-ready', go, { once: true });
    document.addEventListener('hshs:page', function (e) {
      if (!e || !e.detail || e.detail.page !== 'home') return;
      if (!isPage()) return;
      global.__hshsHomeMounted = false;
      go();
    });
    document.addEventListener('hshs:content-created', function () {
      if (isPage()) renderData();
    });
    document.addEventListener('hshs:auth', function () {
      if (!isPage()) return;
      loadHomeStats().then(paintStats).catch(function () { paintStats({ error: true }); });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(typeof window !== 'undefined' ? window : this);
