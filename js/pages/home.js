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
    return new Promise(function (resolve) {
      if (id && document.getElementById(id)) { resolve(); return; }
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = src;
      if (id) link.id = id;
      link.onload = resolve;
      link.onerror = resolve;
      document.head.appendChild(link);
    });
  }

  function loadScriptOnce(src, id) {
    return new Promise(function (resolve) {
      if (id && document.getElementById(id)) { resolve(); return; }
      var script = document.createElement('script');
      script.src = src;
      script.async = false;
      if (id) script.id = id;
      var settled = false;
      function finish() { if (settled) return; settled = true; clearTimeout(timer); resolve(); }
      var timer = setTimeout(finish, 5000);
      script.onload = finish;
      script.onerror = finish;
      document.head.appendChild(script);
    });
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;' })[c];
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

  function eventCard(ev) {
    if (!ev) return '<div class="home-empty"><i class="fas fa-calendar-days"></i><strong>No events yet</strong></div>';
    var rawDate = ev.date || ev.starts_at || ev.startsAt || ev.start_date || ev.startDate || Date.now();
    var d = typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? new Date(rawDate + 'T00:00:00') : new Date(rawDate);
    if (isNaN(d)) d = new Date();
    return '<article class="home-event-card"><div class="home-event-date"><small>' +
      esc(d.toLocaleString('en-US', { month: 'short' })) + '</small><strong>' + esc(String(d.getDate())) +
      '</strong></div><div><h3>' + esc(ev.title || ev.name || 'School event') + '</h3><p>' +
      esc(ev.location || ev.description || '') + '</p></div></article>';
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
          db.getPosts ? db.getPosts(12) : [],
          db.getPhotos ? db.getPhotos(12) : [],
          db.getVideos ? db.getVideos(8) : []
        ]);
        posts = (lists[0] || []).map(function (p) { p._table = 'posts'; return p; }).concat(
          (lists[1] || []).map(function (p) { p.type = p.type || 'photo'; p._table = 'photos'; return p; }),
          (lists[2] || []).map(function (p) { p.type = 'video'; p._table = 'videos'; return p; })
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
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 3000) : null;
      var response;
      try { response = await fetch(base + '/home/hero', { cache: 'no-store', signal: controller ? controller.signal : undefined }); }
      finally { if (timer) clearTimeout(timer); }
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
      if (db && typeof db.getAnalytics === 'function') {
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
        el.classList.add('is-stat-loading');
        el.setAttribute('aria-busy', 'true');
        el.removeAttribute('data-count');
        el.textContent = '';
        remembered[id] = null;
        return;
      }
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

  function calmFeatured(grid) {
    if (!grid) return;
    grid.innerHTML = '<div class="home-empty home-feature-empty"><i class="fas fa-image" aria-hidden="true"></i><strong>Nothing featured right now</strong><button type="button" class="hshs-retry-pill" data-hshs-home-retry>Try again</button></div>';
    var retryButton = grid.querySelector('[data-hshs-home-retry]');
    if (retryButton) retryButton.addEventListener('click', function () {
      grid.innerHTML = '<div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div>';
      renderData();
    });
  }

  function calmTrend(el) {
    if (!el) return;
    el.innerHTML = '<div class="home-empty home-trend-empty"><strong>Nothing trending yet</strong></div>';
  }
  function bounded(promise, ms, fallback) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(fallback); } }, ms);
      Promise.resolve(promise).then(function (value) { if (done) return; done = true; clearTimeout(timer); resolve(value); }, function () { if (done) return; done = true; clearTimeout(timer); resolve(fallback); });
    });
  }

  async function loadUpcomingEvents() {
    var db = global.db;
    if (!db) return [];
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
    }
    return [];
  }

  async function renderData() {
    var token = ++renderToken;
    var containers = {
      home_hero: document.querySelector('.vibe-hero-photos'),
      home_featured: document.getElementById('featuredGrid'),
      home_trending_left: document.getElementById('homeTrendA'),
      home_trending_right: document.getElementById('homeTrendB')
    };
    try {
      var results = await Promise.all([
        bounded(import('/js/media-slots.js?v=261201homefix1').then(function (mediaSlots) {
          return mediaSlots.loadSlots(Object.keys(containers), containers, { skeletonCount: 3 });
        }), 8000, null),
        bounded(loadHomeStats(), 6500, { totalPhotos: null, totalVideos: null, totalStudents: null, totalLikes: null }),
        bounded(loadUpcomingEvents(), 5000, [])
      ]);
      if (token !== renderToken) return;
      paintStats(results[1] || {});
      var grid = document.getElementById("featuredGrid");
      if (!results[0] || !featuredHasCards(grid)) {
        var fallback = await bounded(loadReal(), 6000, null);
        if (token !== renderToken) return;
        if (fallback && fallback.posts && fallback.posts.length) {
          var featured = withMedia(fallback.posts).slice(0, 6);
          if (featured.length && grid) {
            grid.innerHTML = featured.map(function (p, i) { return postCard(p, i); }).join('');
            animateHeroPhotos(featured);
          }
          var trending = fallback.posts.slice().sort(function (a, b) { return (b.likes || 0) - (a.likes || 0); }).slice(0, 2);
          var trendLeft = document.getElementById('homeTrendA');
          var trendRight = document.getElementById('homeTrendB');
          if (trendLeft && trending[0]) trendLeft.innerHTML = trendCard(trending[0], 1);
          if (trendRight && trending[1]) trendRight.innerHTML = trendCard(trending[1], 2);
        }
      }
      if (!featuredHasCards(grid)) calmFeatured(grid);
      ["homeTrendA", "homeTrendB"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el && el.querySelector('.hshs-sk-split') && !el.querySelector('.home-trend-item')) calmTrend(el);
      });
      bounded(applyCustomHero(), 3500, null);
      var eventA = document.getElementById("homeEventA");
      var eventB = document.getElementById("homeEventB");
      var upcoming = Array.isArray(results[2]) ? results[2] : [];
      if (eventA) eventA.innerHTML = upcoming.length ? eventCard(upcoming[0]) : '<div class="home-empty"><i class="fas fa-calendar-days"></i><strong>No upcoming events</strong><p>Check the Events page for school updates.</p></div>';
      if (eventB) {
        eventB.hidden = !upcoming[1];
        eventB.innerHTML = upcoming[1] ? eventCard(upcoming[1]) : '';
      }
      var trendSection = document.getElementById('homeTrendA') && document.getElementById('homeTrendA').closest('.home-section');
      var trendA = document.getElementById('homeTrendA');
      var trendB = document.getElementById('homeTrendB');
      if (trendSection) trendSection.hidden = (!trendA || trendA.hidden) && (!trendB || trendB.hidden);
    } catch (error) {
      if (token !== renderToken) return;
      console.error('[HSHS] Managed home media failed:', error && error.message || error);
      var grid = document.getElementById('featuredGrid');
      if (grid) calmFeatured(grid);
    }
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
    setTimeout(run, 900);
  }

  async function mount() {
    if (!isPage() || !global.HshsRender || global.__hshsHomeMounted) return;
    if (global.HshsShell) global.HshsShell.ensureShell();
    var root = document.getElementById('hshs-page');
    if (!root) {
      root = document.createElement('div');
      root.id = 'hshs-page';
      document.body.appendChild(root);
    }
    document.documentElement.setAttribute('data-hshs-page', 'home');
    if (global.HshsPaint) global.HshsPaint.now();
    loadOnce('/css/home.css?v=261124mediafix1', 'hshs-home-css');
    loadOnce('/css/hshs-home-polish.css?v=261124mediafix1', 'hshs-home-polish-css');
    loadOnce('/css/hshs-vibe-home.css?v=261124mediafix1', 'hshs-vibe-home-css');
    loadOnce('/css/hshs-glass.css?v=261124mediafix1', 'hshs-glass-css');
    loadOnce('/css/hshs-media-cards.css?v=261124mediafix1', 'hshs-media-cards-css');
    var tpl = global.HshsTemplates && global.HshsTemplates.home;
    if (!tpl) {
      showBootFallback();
      global.__hshsHomeMounted = true;
      if (typeof window.__hshsRevealPage === "function") window.__hshsRevealPage();
      document.dispatchEvent(new CustomEvent("hshs:page"));
      return;
    }
    if (global.HshsRender.mountHTML) global.HshsRender.mountHTML(root, tpl);
    else root.innerHTML = tpl;
    var grid = document.getElementById('featuredGrid');
    if (grid && !grid.querySelector('.home-feature-card') && !grid.querySelector('.home-skeleton')) {
      grid.innerHTML = '<div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div>';
    }
    await loadScriptOnce('/js/hshs-media-cards.js?v=261124mediafix1', 'hshs-media-cards');
    renderData();
    global.__hshsHomeMounted = true;
    if (typeof window.__hshsRevealPage === 'function') window.__hshsRevealPage();
    document.dispatchEvent(new CustomEvent('hshs:page'));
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
    root.innerHTML = '<section class="hshs-home-boot-fallback" style="min-height:65vh;display:grid;place-content:center;text-align:center;padding:24px;color:#fff;background:#071433"><h1>HSHS World</h1><p>Home is taking longer than expected to start.</p><p>Check your connection, or retry.</p><button type="button" id="hshsHomeBootRetry" style="padding:12px 20px;border:0;border-radius:14px;background:#6d7cff;color:#fff;font-weight:700">Retry</button></section>';
    var retry = document.getElementById('hshsHomeBootRetry');
    if (retry) retry.addEventListener('click', function () { location.reload(); });
    if (typeof window.__hshsRevealPage === 'function') window.__hshsRevealPage();
    else {
      document.documentElement.classList.remove('hshs-booting');
      document.documentElement.classList.add('hshs-ready');
    }
  }

  function boot() {
    var bootFallbackTimer = setTimeout(showBootFallback, 9000);
    function go() {
      if (!isPage()) return;
      if (!global.HshsRender) { setTimeout(go, 40); return; }
      clearTimeout(bootFallbackTimer);
      mount();
    }
    if (global.HshsApp && typeof global.HshsApp.whenReady === 'function') global.HshsApp.whenReady(go);
    else if (global.HshsApp && global.HshsApp.isReady && global.HshsApp.isReady()) go();
    else document.addEventListener('hshs:foundation-ready', go, { once: true });
    document.addEventListener('hshs:content-created', function () {
      if (isPage()) setTimeout(renderData, 200);
    });
    document.addEventListener('hshs:auth', function () {
      if (!isPage()) return;
      bounded(loadHomeStats(), 6500, { totalPhotos: null, totalVideos: null, totalStudents: null, totalLikes: null }).then(paintStats);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(typeof window !== 'undefined' ? window : this);
