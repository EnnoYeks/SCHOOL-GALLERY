(function (global) {
  'use strict';
  if (global.__hshsSpotlightPageModule) return;
  global.__hshsSpotlightPageModule = true;
  var PAGE = 'spotlight';
  var HALLS = [
    { id: 'all', label: 'All', icon: 'fa-border-all' },
    { id: 'academics', label: 'Academics', icon: 'fa-book' },
    { id: 'sports', label: 'Sports', icon: 'fa-basketball-ball' },
    { id: 'arts', label: 'Arts', icon: 'fa-palette' },
    { id: 'leadership', label: 'Leadership', icon: 'fa-crown' },
    { id: 'community', label: 'Community', icon: 'fa-heart' },
    { id: 'events', label: 'Events', icon: 'fa-calendar' }
  ];
  var state = { posts: [], hall: [], filter: 'all', anniversary: null, postsLoading: false, hallLoading: false, postsError: false, hallError: false };
  function isPage() { var f = global.HshsPaths ? HshsPaths.key() : ''; return f === PAGE || (global.HshsRoute && global.HshsRoute.is(PAGE)); }
  function base() { return '/'; }
  function loadCss() {
    if (document.querySelector('link[data-hshs-css="css/spotlight.css"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base() + 'css/spotlight.css?v=261130hall1'; l.setAttribute('data-hshs-css', 'css/spotlight.css'); document.head.appendChild(l);
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>'"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]; }); }
  function dateValue(v) { var d = v && v.toDate ? v.toDate() : new Date(v || 0); return isNaN(d.getTime()) ? 0 : d.getTime(); }
  function score(p) { return Number(p.likes || 0) * 3 + Number(p.comments || 0) * 2 + Number(p.views || 0) * 0.05 + Number(p.shares || 0); }
  function media(p) { return p.imageUrl || p.image || p.thumbnailUrl || p.mediaURL || p.mediaUrl || ''; }
  function author(p) { return p.author || p.authorName || p.displayName || p.userName || 'HSHS Student'; }
  function hallOf(p) {
    var raw = String(p.category || p.type || 'community').toLowerCase();
    if (/sport/.test(raw)) return 'sports'; if (/art|music|drama/.test(raw)) return 'arts'; if (/lead/.test(raw)) return 'leadership';
    if (/event|grad/.test(raw)) return 'events'; if (/academ|science|book|study/.test(raw)) return 'academics'; return 'community';
  }
  function hallLabel(id) { var hit = HALLS.filter(function (h) { return h.id === id; })[0]; return hit ? hit.label : 'Community'; }
  function initial(name) { return esc(String(name || 'H').trim().charAt(0).toUpperCase() || 'H'); }
  function safeImage(url) { return /^https:\/\/pub-cf880c90c5ff4ca697baac59284a6024\.r2\.dev\/[\w./-]+$/i.test(String(url || '')) || /^\/assets\/[\w./-]+$/i.test(String(url || '')); }
  function featureHtml(p) {
    if (!p) return '<div class="sp-empty"><i class="fas fa-star"></i><strong>The week is still open</strong><p>When a school post is shared, the most active moment becomes the featured spotlight.</p></div>';
    var img = media(p);
    var ini = initial(author(p));
    return '<article class="sp-feature-body"><div class="sp-feature-media">' + (img ? '<img loading="lazy" src="' + esc(img) + '" alt="' + esc(p.title || author(p)) + '" data-ini="' + ini + '" onerror="var s=document.createElement(\'span\');s.textContent=this.dataset.ini||\'H\';this.replaceWith(s)">' : '<span>' + ini + '</span>') + '</div><div><span class="sp-pill">' + esc(hallLabel(hallOf(p))) + '</span><h3>' + esc(author(p)) + '</h3><p class="sp-title">' + esc(p.title || p.description || '') + '</p><p>' + esc(p.description || 'Recognized from HSHS campus activity.') + '</p><div class="sp-metrics"><span><i class="fas fa-heart"></i> ' + Number(p.likes || 0) + '</span><span><i class="fas fa-eye"></i> ' + Number(p.views || 0) + '</span><span><i class="fas fa-comment"></i> ' + Number(p.comments || 0) + '</span></div><button type="button" class="sp-open" data-spotlight-id="' + esc(p.id) + '">Open spotlight</button></div></article>';
  }
  function cardHtml(p) {
    var img = media(p);
    var ini = initial(author(p));
    return '<button type="button" class="sp-card" data-spotlight-id="' + esc(p.id) + '"><div class="sp-card-media">' + (img ? '<img loading="lazy" src="' + esc(img) + '" alt="' + esc(p.title || author(p)) + '" data-ini="' + ini + '" onerror="var s=document.createElement(\'span\');s.textContent=this.dataset.ini||\'H\';this.replaceWith(s)">' : '<span>' + ini + '</span>') + '</div><div><span>' + esc(hallLabel(hallOf(p))) + '</span><strong>' + esc(author(p)) + '</strong><small>' + esc(p.title || '') + '</small></div></button>';
  }
  function visible() { return state.posts.filter(function (p) { return state.filter === 'all' || hallOf(p) === state.filter; }); }
  function renderStats() {
    var box = document.getElementById('spStats'); if (!box) return;
    if (state.postsLoading) { box.innerHTML = global.HshsPaint && global.HshsPaint.markup ? global.HshsPaint.markup.memory(3) : '<div role="status">Loading statistics…</div>'; return; }
    var people = {}; state.posts.forEach(function (p) { people[author(p)] = 1; });
    box.innerHTML = [[state.posts.length, 'Moments'], [Object.keys(people).length, 'Creators'], [state.hall.length, 'Hall of Fame']].map(function (x) { return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('');
  }
  function renderFilters() {
    var box = document.getElementById('spFilters'); if (!box) return;
    box.innerHTML = HALLS.map(function (h) { return '<button type="button" class="' + (state.filter === h.id ? 'is-on' : '') + '" data-filter="' + h.id + '"><i class="fas ' + h.icon + '"></i> ' + h.label + '</button>'; }).join('');
    box.onclick = function (e) { var btn = e.target.closest('[data-filter]'); if (!btn) return; state.filter = btn.getAttribute('data-filter'); renderBoard(); };
  }
  function renderBoard() {
    var grid = document.getElementById('spotlightGrid'), featured = document.getElementById('featuredStudent'), list = visible();
    if (state.postsLoading) {
      var skeleton = global.HshsPaint && global.HshsPaint.markup ? global.HshsPaint.markup.feed(3) : '<div role="status">Loading spotlight…</div>';
      if (featured) featured.innerHTML = skeleton;
      if (grid) grid.innerHTML = skeleton;
    } else if (state.postsError) {
      var error = '<div class="sp-empty"><strong>Spotlight moments could not load</strong><p>Check your connection and retry.</p><button type="button" data-spotlight-retry>Retry</button></div>';
      if (featured) featured.innerHTML = error;
      if (grid) grid.innerHTML = error;
    } else {
      if (featured) featured.innerHTML = featureHtml(list[0] || state.posts[0] || null);
      if (grid) grid.innerHTML = list.length ? list.slice(0, 12).map(cardHtml).join('') : '<div class="sp-empty"><i class="fas fa-compass"></i><strong>Nothing in this hall yet</strong><p>Share a photo or video in that area, or nominate someone below.</p></div>';
    }
    renderFilters(); renderStats(); renderHall(); renderCats(); wireModal();
  }
  function renderHall() {
    var box = document.getElementById('hallOfFameList'); if (!box) return;
    if (state.hallLoading) { box.innerHTML = global.HshsPaint && global.HshsPaint.markup ? global.HshsPaint.markup.memory(3) : '<div role="status">Loading recognitions…</div>'; return; }
    if (state.hallError) { box.innerHTML = '<div class="sp-empty"><strong>Recognitions could not load</strong><button type="button" data-spotlight-retry>Retry</button></div>'; }
    else box.innerHTML = state.hall.length ? state.hall.map(function (p) {
      var ini = initial(p.name);
      var img = safeImage(p.portrait_url) ? '<img loading="lazy" src="' + esc(p.portrait_url) + '" alt="Portrait of ' + esc(p.name) + '" data-ini="' + ini + '" onerror="var s=document.createElement(\'span\');s.className=\'sp-hof-initial\';s.textContent=this.dataset.ini||\'H\';this.replaceWith(s)">' : '<span class="sp-hof-initial">' + ini + '</span>';
      return '<article class="sp-hof-card"><div class="sp-hof-photo">' + img + '</div><div class="sp-hof-copy"><span class="sp-pill">' + esc(hallLabel(p.category)) + '</span><h3>' + esc(p.name) + '</h3><strong>' + esc(p.title) + '</strong><p>' + esc(p.editorial || p.achievement || '') + '</p><button type="button" class="sp-hof-more" data-hof-id="' + esc(p.id) + '">Read their story <i class="fas fa-arrow-right"></i></button></div></article>';
    }).join('') : '<div class="sp-empty compact"><strong>Hall of Fame is being prepared</strong><p>Recognitions will appear here once published by the school.</p></div>';
    box.onclick = function (e) { var btn = e.target.closest('[data-hof-id]'); if (!btn) return; var person = state.hall.find(function (x) { return String(x.id) === btn.dataset.hofId; }); if (person) openHall(person); };
  }
  function renderCats() {
    var cats = document.getElementById('spotlightCategories'); if (!cats) return;
    if (state.postsLoading) { cats.innerHTML = global.HshsPaint && global.HshsPaint.markup ? global.HshsPaint.markup.memory(4) : '<div role="status">Loading categories…</div>'; return; }
    cats.innerHTML = HALLS.filter(function (h) { return h.id !== 'all'; }).map(function (h) {
      var n = state.posts.filter(function (p) { return hallOf(p) === h.id; }).length;
      return '<button type="button" data-filter="' + h.id + '"><i class="fas ' + h.icon + '"></i><strong>' + h.label + '</strong><small>' + n + ' moment' + (n === 1 ? '' : 's') + '</small></button>';
    }).join('');
    cats.onclick = function (e) { var btn = e.target.closest('[data-filter]'); if (!btn) return; state.filter = btn.getAttribute('data-filter'); var board = document.querySelector('.sp-board'); if (board) board.scrollIntoView({ behavior: 'smooth', block: 'start' }); renderBoard(); };
  }
  function openContent(title, subtitle, image, detail) {
    var modal = document.getElementById('studentModal'), body = document.getElementById('modalBody'); if (!modal || !body) return;
    body.innerHTML = (image ? '<img src="' + esc(image) + '" alt="' + esc(title) + '" onerror="this.hidden=true">' : '') + '<span class="sp-pill">' + esc(subtitle) + '</span><h2 id="spSheetTitle">' + esc(title) + '</h2><p>' + esc(detail || '') + '</p>';
    modal.hidden = false;
  }
  function openHall(person) { openContent(person.name, person.title + ' · ' + hallLabel(person.category), safeImage(person.portrait_url) ? person.portrait_url : '', person.achievement || person.editorial); }
  function wireModal() {
    var modal = document.getElementById('studentModal'), close = document.getElementById('closeModal'), overlay = document.getElementById('modalOverlay');
    if (!modal || modal.dataset.ready) return; modal.dataset.ready = '1';
    function shut() { modal.hidden = true; }
    document.getElementById('hshs-page').addEventListener('click', function (e) { var btn = e.target.closest('[data-spotlight-id]'); if (!btn) return; var p = state.posts.find(function (x) { return String(x.id) === btn.dataset.spotlightId; }); if (p) openContent(author(p), hallLabel(hallOf(p)), media(p), p.description || p.title); });
    if (close) close.onclick = shut; if (overlay) overlay.onclick = shut;
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  }
  function renderAnniversary() {
    var box = document.getElementById('spAnniversary'); if (!box) return;
    var a = state.anniversary;
    if (!a || a.enabled !== true || !/^\d{4}-\d{2}-\d{2}$/.test(String(a.date || ''))) { box.hidden = true; return; }
    box.hidden = false;
    var target = new Date(a.date + 'T00:00:00+03:00'), now = new Date(), days = Math.ceil((target.getTime() - now.getTime()) / 86400000);
    box.innerHTML = '<div><span class="sp-eyebrow">COUNTING DOWN TO</span><h2>' + esc(a.title || 'HSHS Anniversary') + '</h2><p>' + esc(a.description || '') + '</p></div><strong class="sp-countdown">' + (days > 0 ? days + '<small>days to go</small>' : days === 0 ? 'Today!' : 'Celebrating our story') + '</strong>';
  }
  async function token() {
    var user = global.hshsAuthUser || (global.firebase && global.firebase.auth && global.firebase.auth().currentUser);
    if (!user || user.isAnonymous || user.emailVerified !== true) throw new Error('Sign in with a verified email before submitting a nomination.');
    return user.getIdToken();
  }
  function wireForm() {
    var form = document.getElementById('spNominateForm'); if (!form || form.dataset.ready) return; form.dataset.ready = '1';
    form.addEventListener('submit', async function (e) {
      e.preventDefault(); var submit = form.querySelector('[type="submit"]'), status = document.getElementById('spFormStatus');
      if (submit) submit.disabled = true; if (status) status.textContent = 'Submitting securely…';
      try {
        var data = new FormData(form), idToken = await token();
        var response = await fetch('/api/spotlight', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken }, body: JSON.stringify({ nominee_name: data.get('name'), category: String(data.get('category') || '').toLowerCase(), achievement: data.get('note') }) });
        var result = await response.json().catch(function () { return {}; });
        if (!response.ok) throw new Error(result.error || 'Could not submit nomination.');
        form.reset(); if (status) status.textContent = 'Nomination received. The school team will review it before publication.';
      } catch (error) { if (status) status.textContent = error.message || 'Could not submit nomination.'; }
      finally { if (submit) submit.disabled = false; }
    });
  }
  async function loadData() {
    state.postsLoading = true; state.hallLoading = true; state.postsError = false; state.hallError = false;
    renderBoard();
    var postsTask = (async function () {
      try {
        if (!global.db || !global.db.getPosts) throw new Error('Posts database is unavailable');
        var posts = await global.db.getPosts(60, 0);
        state.posts = (posts || []).filter(function (p) { return p && p.id; }).sort(function (a, b) { return score(b) - score(a) || dateValue(b.createdAt || b.timestamp) - dateValue(a.createdAt || a.timestamp); });
      } catch (e) { state.posts = []; state.postsError = true; }
      state.postsLoading = false;
      renderBoard();
    })();
    var hallTask = (async function () {
      try {
        var response = await fetch('/api/spotlight', { headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('Spotlight data unavailable');
        var data = await response.json(); state.hall = Array.isArray(data.hall) ? data.hall : []; state.anniversary = data.anniversary || null;
      } catch (e) { state.hall = []; state.anniversary = null; state.hallError = true; }
      state.hallLoading = false;
      renderHall(); renderAnniversary();
    })();
    await Promise.all([postsTask, hallTask]);
  }
  function mount() {
    if (!isPage() || !global.HshsRender) return;
    var root = document.getElementById('hshs-page'); if (!root) return;
    var tpl = global.HshsTemplates && global.HshsTemplates[PAGE];
    if (tpl && !document.getElementById('featuredStudent')) { if (global.HshsRender.mountHTML) global.HshsRender.mountHTML(root, tpl); else root.innerHTML = tpl; }
    loadCss(); state.posts = []; state.hall = []; state.postsLoading = true; state.hallLoading = true; state.postsError = false; state.hallError = false;
    renderBoard(); wireForm();
    var retryRoot = document.getElementById('hshs-page');
    if (retryRoot && !retryRoot.dataset.spotlightRetryBound) {
      retryRoot.dataset.spotlightRetryBound = '1';
      retryRoot.addEventListener('click', function (event) { if (event.target.closest('[data-spotlight-retry]')) loadData(); });
    }
    loadData();
    if (global.HshsRoute) global.HshsRoute.reveal();
  }
  function boot() {
    function go() { if (!isPage() || !global.HshsRender) return; mount(); }
    if (global.HshsApp && global.HshsApp.whenReady) global.HshsApp.whenReady(go); else document.addEventListener('hshs:foundation-ready', go, { once: true });
    go();
  }
  document.addEventListener('hshs:page', function () { if (isPage()) boot(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})(typeof window !== 'undefined' ? window : this);
