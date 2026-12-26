(function (g) {
  'use strict';
  if (g.__hshsSearchPageModule) return;
  g.__hshsSearchPageModule = true;
  var PAGE = 'search';
  var TAB = 'all';
  var TIMER = 0;
  var KEY = 'hshsWorldSearchRecent';
  var lastQ = '';
  var requestSequence = 0;

  function isPage() {
    try {
      if (g.HshsRegistry && g.HshsRegistry.activeRoute) return g.HshsRegistry.activeRoute().name === PAGE;
    } catch (e) {}
    return (window.HshsPaths ? HshsPaths.key() : '') === 'search';
  }
  function base() { return '/'; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function loadCss() {
    if (document.querySelector('link[data-hshs-search-css]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = base() + 'css/hshs-account.css?v=261210s1';
    l.setAttribute('data-hshs-search-css', '1');
    document.head.appendChild(l);
    var s = document.createElement('link');
    s.rel = 'stylesheet';
    s.href = base() + 'css/hshs-search.css?v=261002follow1';
    document.head.appendChild(s);
  }
  function recents() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }
  function saveRecent(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    var list = recents().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
    list.unshift(q);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 8))); } catch (e) {}
  }
  function mediaOf(p) {
    if (g.HshsStorage && typeof g.HshsStorage.mediaUrl === 'function') return g.HshsStorage.mediaUrl(p) || '';
    var src = p.imageUrl || p.image_url || p.thumbnailUrl || p.thumbnail_url || p.image || p.cover || '';
    return /^(blob:|data:)/i.test(String(src || '')) ? '' : src;
  }
  function isVideo(p) {
    return String(p.type || '').toLowerCase().indexOf('video') !== -1 || !!(p.videoUrl || p.video_url);
  }
  function profileHref(u) {
    if (g.HshsPeople && g.HshsPeople.profileUrl) return g.HshsPeople.profileUrl(u);
    return '/profile/?uid=' + encodeURIComponent(u.uid || u.id || '');
  }
  function realPeople(rows) {
    var api = g.HshsPeople;
    var self = api && api.me ? api.me() : null;
    return (rows || []).filter(function (u) {
      if (api && api.isRealAccount && !api.isRealAccount(u)) return false;
      if (self && (self.uid === u.uid || self.id === u.id)) return false;
      return !!(u && u.uid && u.username);
    });
  }
  function personRow(u) {
    var name = u.name || u.fullName || 'Student';
    var user = String(u.username || '').replace(/^@/, '');
    var photo = u.photoURL || u.avatar || '';
    if (/^(blob:|data:)/i.test(String(photo || ''))) photo = '';
    var ini = esc(name.charAt(0).toUpperCase() || 'S');
    var av = photo
      ? '<img loading="lazy" src="' + esc(photo) + '" alt="" data-ini="' + ini + '" onerror="this.replaceWith(document.createTextNode(this.dataset.ini||\'S\'))">'
      : ini;
    var line = '@' + user;
    if (u.classYear && u.classYear !== 'Campus') line += ' · ' + u.classYear;
    else if (u.house) line += ' · ' + u.house;
    var on = g.HshsPeople && g.HshsPeople.followingLocal && g.HshsPeople.followingLocal(u.uid);
    return '<article class="hs-person">' +
      '<a class="hs-person-main" href="' + esc(profileHref(u)) + '">' +
      '<span class="hs-ava">' + av + '</span>' +
      '<span><b>' + esc(name) + '</b><small>' + esc(line) + '</small></span></a>' +
      '<button type="button" class="hs-follow' + (on ? ' is-on' : '') + '" data-hs-follow="' + esc(u.uid) + '">' +
      (on ? 'Following' : 'Follow') + '</button></article>';
  }
  function mediaCell(p) {
    var route = isVideo(p) ? 'videos' : 'photos';
    var baseHref = window.HshsPaths ? HshsPaths.href(route) : (isVideo(p) ? '/videos/' : '/photos/');
    var href = baseHref + (p.id != null && p.id !== '' ? '?id=' + encodeURIComponent(p.id) : '?q=' + encodeURIComponent(p.title || ''));
    return '<a class="hs-cell" href="' + href + '" title="' + esc(p.title || 'Moment') + '">' +
      (mediaOf(p) ? '<img src="' + esc(mediaOf(p)) + '" alt="' + esc(p.title || 'Moment') + '" loading="lazy" onerror="this.hidden=true;this.parentNode.classList.add(\'hshs-media-error\')">' : '') +
      (isVideo(p) ? '<i class="fas fa-play mark"></i>' : '') +
      '</a>';
  }
  function matchText(item, q) {
    var blob = [
      item.title, item.description, item.caption, item.category, item.classTag,
      item.author, item.name, item.fullName, item.username, item.bio, item.role
    ].join(' ').toLowerCase();
    return blob.indexOf(q) !== -1;
  }
  function paintRecents() {
    var box = $('hsRecent');
    if (!box) return;
    var list = recents();
    if (!list.length) {
      box.innerHTML = '<span class="hs-hint">Searches you make will show up here.</span>';
      return;
    }
    box.innerHTML = list.map(function (q) {
      return '<button type="button" class="hs-chip" data-hs-q="' + esc(q) + '"><i class="fas fa-clock-rotate-left"></i>' + esc(q) + '</button>';
    }).join('');
  }
  async function paintSuggest() {
    var box = $('hsSuggest');
    if (!box) return;
    var rows = [];
    try {
      if (g.HshsPeople && g.HshsPeople.listUsers) rows = await g.HshsPeople.listUsers();
    } catch (e) { rows = []; }
    rows = realPeople(rows).slice(0, 8);
    if (!rows.length) {
      box.innerHTML = '<div class="hs-empty"><p>No classmate accounts yet. Once someone signs up, they show up here.</p></div>';
      return;
    }
    box.innerHTML = rows.map(personRow).join('');
    rows.forEach(function (u) {
      if (!g.HshsPeople || !g.HshsPeople.isFollowing) return;
      g.HshsPeople.isFollowing(u.uid).then(function (on) {
        var btn = box.querySelector('[data-hs-follow="' + u.uid + '"]');
        if (!btn) return;
        btn.textContent = on ? 'Following' : 'Follow';
        btn.classList.toggle('is-on', !!on);
      });
    });
  }
  function showHome(on) {
    var home = $('hsSearchHome');
    var results = $('hsSearchResults');
    if (home) home.hidden = !on;
    if (results) results.hidden = !!on;
  }
  async function gather(q) {
    q = String(q || '').toLowerCase().trim().replace(/^@/, '');
    var people = [];
    var posts = [];
    var photos = [];
    var videos = [];
    var requests = [];
    if (q.length >= 2) {
      try {
        if (g.HshsPeople && g.HshsPeople.search) people = await g.HshsPeople.search(q);
        else if (g.db && g.db.searchUsers) people = await g.db.searchUsers(q, 24);
        // No local/demo-account fallback: only Firebase-authenticated directory results are shown.
      } catch (e) { people = []; }
    }
    if (q.length >= 2 && g.db && typeof g.db.search === 'function') {
      requests = await Promise.allSettled([
        g.db.search(q, 'posts'),
        g.db.search(q, 'photos'),
        g.db.search(q, 'videos')
      ]);
      posts = requests[0].status === 'fulfilled' ? requests[0].value : [];
      photos = requests[1].status === 'fulfilled' ? requests[1].value : [];
      videos = requests[2].status === 'fulfilled' ? requests[2].value : [];
    }
    return { people: realPeople(people), posts: posts || [], photos: photos || [], videos: videos || [] };
  }
  function paintResults(data, q) {
    var people = data.people || [];
    var photos = (data.photos || []).concat((data.posts || []).filter(function (p) { return !isVideo(p); }));
    var videos = (data.videos || []).concat((data.posts || []).filter(isVideo));
    if (TAB === 'people') { photos = []; videos = []; }
    if (TAB === 'photos') { people = []; videos = []; }
    if (TAB === 'videos') { people = []; photos = []; }
    var count = people.length + photos.length + videos.length;
    var countEl = $('hsCount');
    if (countEl) countEl.textContent = count ? (count + ' result' + (count === 1 ? '' : 's') + ' for "' + q + '"') : '';
    var pOut = $('hsPeopleOut');
    var mOut = $('hsMediaOut');
    var empty = $('hsEmpty');
    if (pOut) {
      pOut.innerHTML = people.length ? ('<p class="hs-kicker">People</p>' + people.map(personRow).join('')) : '';
    }
    if (mOut) {
      var cells = (TAB === 'videos' ? videos : TAB === 'photos' ? photos : photos.concat(videos)).slice(0, 24);
      mOut.innerHTML = cells.map(mediaCell).join('');
      mOut.hidden = !cells.length;
    }
    if (empty) {
      empty.hidden = count > 0;
      empty.innerHTML = count ? '' : '<div class="hs-empty"><i class="fas fa-magnifying-glass"></i><h3>No matches</h3><p>Try a classmate name or username.</p></div>';
    }
  }
  async function run(q) {
    q = String(q || '').trim();
    lastQ = q;
    var currentRequest = ++requestSequence;
    var clear = $('hsSearchClear');
    if (clear) clear.hidden = q.length === 0;
    if (q.length < 2) {
      showHome(true);
      return;
    }
    showHome(false);
    var empty = $('hsEmpty');
    if (empty) { empty.hidden = true; empty.innerHTML = ''; }
    var media = $('hsMediaOut');
    if (media) {
      media.hidden = false;
      media.innerHTML = (g.HshsPaint && g.HshsPaint.markup) ? g.HshsPaint.markup.feed(4) : '<article class="hshs-sk-card"></article><article class="hshs-sk-card"></article>';
    }
    var data = await gather(q);
    if (currentRequest !== requestSequence || lastQ !== q) return;
    paintResults(data, q);
    saveRecent(q);
    paintRecents();
  }
  function bind() {
    if (g.__hshsSearchPageBound) return;
    g.__hshsSearchPageBound = true;
    document.addEventListener('input', function (e) {
      if (!isPage() || e.target.id !== 'hsSearchInput') return;
      clearTimeout(TIMER);
      TIMER = setTimeout(function () { run(e.target.value); }, 220);
    });
    document.addEventListener('submit', function (e) {
      if (!isPage() || e.target.id !== 'hsSearchForm') return;
      e.preventDefault();
      var input = $('hsSearchInput');
      run(input && input.value);
    });
    document.addEventListener('click', function (e) {
      if (!isPage()) return;
      var tab = e.target.closest('[data-hs-tab]');
      if (tab) {
        TAB = tab.getAttribute('data-hs-tab') || 'all';
        document.querySelectorAll('[data-hs-tab]').forEach(function (b) {
          var on = b === tab;
          b.classList.toggle('on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var input = $('hsSearchInput');
        if (input && input.value.trim()) run(input.value);
        return;
      }
      var chip = e.target.closest('[data-hs-q]');
      if (chip) {
        var input2 = $('hsSearchInput');
        if (input2) input2.value = chip.getAttribute('data-hs-q') || '';
        run(chip.getAttribute('data-hs-q'));
        return;
      }
      if (e.target.closest('#hsSearchClear')) {
        var input3 = $('hsSearchInput');
        if (input3) input3.value = '';
        run('');
        if (input3) input3.focus();
        return;
      }
      var fol = e.target.closest('[data-hs-follow]');
      if (fol) {
        e.preventDefault();
        e.stopPropagation();
        var uid = fol.getAttribute('data-hs-follow');
        if (!g.HshsPeople || !g.HshsPeople.me || !g.HshsPeople.me()) {
          location.href = (window.HshsPaths ? HshsPaths.href('login') : '/login/') + '?next=' + encodeURIComponent(location.pathname + location.search);
          return;
        }
        fol.disabled = true;
        g.HshsPeople.toggleFollow(uid).then(function (res) {
          fol.disabled = false;
          if (!res || !res.ok) return;
          fol.textContent = res.following ? 'Following' : 'Follow';
          fol.classList.toggle('is-on', !!res.following);
        });
      }
    }, true);
  }
  function mount() {
    if (!isPage() || !g.HshsRender || !g.HshsTemplates || !g.HshsTemplates.search) return;
    var root = document.getElementById('hshs-page');
    if (!root) {
      root = document.createElement('div');
      root.id = 'hshs-page';
      document.body.appendChild(root);
    }
    loadCss();
    g.HshsRender.mountHTML(root, g.HshsTemplates.search);
    document.documentElement.setAttribute('data-hshs-page', PAGE);
    document.body.classList.add('has-mobile-shell');
    bind();
    paintRecents();
    paintSuggest();
    if(g.HshsRoute&&g.HshsRoute.reveal)g.HshsRoute.reveal();
    var params = new URLSearchParams(location.search);
    var q = params.get('q') || '';
    var input = $('hsSearchInput');
    if (q && input) {
      input.value = q;
      run(q);
    } else if (input) {
      setTimeout(function () { input.focus(); }, 80);
    }
  }
  function boot() {
    var go = function () {
      if (!isPage()) return;
      if (!g.HshsRender) return;
      mount();
    };
    if (g.HshsApp && g.HshsApp.whenReady) g.HshsApp.whenReady(go);
    else document.addEventListener('hshs:foundation-ready', go, { once: true });
    document.addEventListener('hshs:page', function () { if (isPage()) go(); });
  }
  g.HshsSearchPage = { mount: mount };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(typeof window !== 'undefined' ? window : this);
