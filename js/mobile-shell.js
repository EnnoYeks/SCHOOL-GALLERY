/**
 * HSHS mobile shell
 * In-app taps mount the page template (same path as Home) instead of
 * dumping the fetched HTML file into #hshs-page.
 */
(function () {
  if (window.__hshsTemplateNav) return;
  window.__hshsTemplateNav = true;
  window.__hshsMobileShell = true;
  window.__hshsMobileShellBoot = true;

  var VER = '261225sw4';
  var ALIAS = {
    '': 'home',
    index: 'home',
    'index.html': 'home',
    vibe: 'buzz',
    studio: 'videos',
    clips: 'buzz',
    shorts: 'buzz',
    contat: 'contact',
    'events.html': 'events'
  };
  var TITLES = {
    home: 'HSHS World',
    gallery: 'Gallery',
    photos: 'Photos',
    videos: 'HSHS Studio',
    buzz: 'Buzz',
    trending: 'Trending',
    spotlight: 'Spotlight',
    polls: 'Polls',
    memories: 'Memories',
    events: 'Events',
    more: 'More',
    about: 'About',
    contact: 'Contact',
    profile: 'Profile',
    settings: 'Settings',
    notifications: 'Notifications',
    saved: 'Saved',
    search: 'Search',
    chat: 'Chat'
  };
  var PAGE_CSS = {
    home: ['home.css', 'hshs-home-polish.css', 'hshs-vibe-home.css', 'hshs-media-cards.css'],
    gallery: ['gallery.css', 'hshs-wave.css', 'hshs-media-cards.css'],
    photos: ['photos.css', 'photos-campus.css', 'hshs-media-cards.css'],
    videos: ['videos.css', 'vibe.css', 'hshs-hub.css', 'hshs-media-cards.css'],
    buzz: ['buzz.css', 'hshs-wave.css', 'hshs-media-cards.css'],
    chat: ['hshs-chat-ui.css', 'hshs-chat-desktop.css', 'hshs-chat-blueprint.css'],
    about: ['hshs-about.css'],
    contact: ['hshs-contact.css'],
    trending: ['trending.css', 'hshs-hub.css', 'hshs-media-cards.css'],
    polls: ['polls.css', 'hshs-hub.css'],
    memories: ['memories.css', 'hshs-media-cards.css'],
    events: ['hshs-events.css', 'hshs-media-cards.css'],
    more: ['hshs-more.css', 'hshs-hub.css'],
    search: ['hshs-search.css', 'hshs-account.css', 'hshs-media-cards.css'],
    spotlight: ['spotlight.css', 'hshs-media-cards.css'],
    settings: ['hshs-settings.css'],
    profile: ['hshs-profile.css', 'hshs-profile-photo.css', 'hshs-media-cards.css'],
    notifications: ['hshs-account.css', 'hshs-hub.css'],
    saved: ['hshs-account.css', 'hshs-media-cards.css']
  };
  var HARD = { admin: 1, login: 1, 'edit-profile': 1, upload: 1 };
  var GUEST_PIC = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#7038A5"/><circle cx="32" cy="24" r="10" fill="white"/><path d="M14 54c4-12 14-18 18-18s14 6 18 18" fill="white"/></svg>'
  );
  var loadedScripts = Object.create(null);

  function currentFile() {
    var key = window.HshsPaths ? HshsPaths.key() : (location.pathname.split('/').filter(Boolean).pop() || 'home');
    if (!key || key === 'home' || key === 'index') return 'index.html';
    return key + '.html';
  }
  function inSub() {
    return false;
  }
  // Root-absolute hrefs so they work from any route (/vibe, /gallery, etc.)
  function abs(path) {
    if (!path) return '/';
    if (path.charAt(0) === '/') return path;
    if (path.charAt(0) === '#') return path;
    return '/' + path.replace(/^\/+/, '');
  }
  function homeHref() { return '/'; }
  function sub(name) {
    // map file names to clean app paths where possible
    var map = {
      'buzz.html': '/buzz',
      'clips.html': '/buzz',
      'shorts.html': '/buzz',
      'gallery.html': '/gallery',
      'photos.html': '/photos',
      'videos.html': '/videos',
      'trending.html': '/trending',
      'spotlight.html': '/spotlight',
      'polls.html': '/polls',
      'memories.html': '/memories',
      'events.html': '/events',
      'more.html': '/more',
      'about.html': '/about',
      'contact.html': '/contact',
      'profile.html': '/profile',
      'settings.html': '/settings',
      'chat.html': '/chat',
      'admin.html': '/admin',
      'login.html': '/login',
      'notifications.html': '/notifications',
      'saved.html': '/saved',
      'search.html': '/search'
    };
    return map[name] || abs(name);
  }
  function jsBase() { return '/js/'; }
  function cssBase() { return '/css/'; }
  function pageName(url) {
    if (window.HshsPaths) {
      var target = url;
      if (target) {
        try { target = new URL(target, location.href).pathname; } catch (e) {}
      }
      var key = target ? HshsPaths.key(target) : HshsPaths.key();
      return ALIAS[key] || ALIAS[key + '.html'] || key || 'home';
    }
    var file = currentFile();
    try {
      if (url) file = (new URL(url, location.href).pathname.split('/').filter(Boolean).pop() || 'index.html').toLowerCase();
    } catch (e) {}
    var key = file.replace(/\.html$/, '');
    return ALIAS[file] || ALIAS[key] || key || 'home';
  }
  var PAGE_FILES = {
    'gallery.html': 1, 'photos.html': 1, 'videos.html': 1, 'trending.html': 1,
    'spotlight.html': 1, 'polls.html': 1, 'memories.html': 1, 'events.html': 1, 'about.html': 1,
    'contact.html': 1, 'contat.html': 1, 'profile.html': 1, 'settings.html': 1,
    'admin.html': 1, 'clips.html': 1, 'shorts.html': 1, 'buzz.html': 1,
    'chat.html': 1, 'more.html': 1, 'search.html': 1, 'saved.html': 1,
    'notifications.html': 1, 'login.html': 1, 'edit-profile.html': 1
  };
  function appRoot() {
    return '/';
  }
  function canonicalize(url) {
    var next = new URL(url, location.href);
    if (next.origin !== location.origin) return next;
    var path = next.pathname || '/';
    var file = (path.split('/').filter(Boolean).pop() || 'index').toLowerCase();
    if (file === 'index.html') file = 'index';
    var known = file === 'index' || PAGE_FILES[file] || PAGE_FILES[file + '.html'] || PAGE_FILES[file.replace(/\.html$/, '') + '.html'];
    if (!known && path.indexOf('/index/') === -1 && !/\.html$/i.test(path)) return next;
    var target = window.HshsPaths ? HshsPaths.href(path + next.search + next.hash) : path;
    var clean = new URL(target, location.origin);
    next.pathname = clean.pathname;
    next.search = clean.search;
    next.hash = clean.hash;
    return next;
  }
  function fixLinks(scope) {
    var root = scope || document;
    root.querySelectorAll('a[href]').forEach(function (a) {
      var raw = a.getAttribute('href') || '';
      if (!raw || raw.charAt(0) === '#' || raw.indexOf('mailto:') === 0 || raw.indexOf('tel:') === 0) return;
      // skip already absolute app routes
      if (raw.charAt(0) === '/' && raw.indexOf('/index/') === -1) return;
      try {
        var next = canonicalize(a.href);
        if (next.origin !== location.origin) return;
        a.setAttribute('href', next.pathname + next.search + next.hash);
      } catch (e) {}
    });
  }
  function isAdmin() {
    try { return !!localStorage.getItem('adminToken'); } catch (e) { return false; }
  }
  function guestMe() {
    var p = {};
    try {
      if (window.profileManager && typeof window.profileManager.getProfile === 'function') {
        p = window.profileManager.getProfile() || {};
      }
    } catch (e) {}
    try {
      var stored = JSON.parse(localStorage.getItem('userProfile') || 'null');
      if (stored) p = Object.assign({}, stored, p);
    } catch (e) {}
    var photo = p.profilePhoto || GUEST_PIC;
    if (!photo || /placeholder/i.test(photo)) photo = GUEST_PIC;
    var klass = p.className && p.className !== 'N/A' ? p.className : 'Hawthorne Scribner';
    var role = p.role ? String(p.role) : 'Student';
    return {
      name: p.fullName || 'Guest student',
      line: role.charAt(0).toUpperCase() + role.slice(1) + ' · ' + klass,
      photo: photo
    };
  }
  function fillMoreMe() {
    var me = guestMe();
    var name = document.getElementById('moreMeName');
    var line = document.getElementById('moreMeLine');
    var pic = document.getElementById('moreMePic');
    if (name) name.textContent = me.name;
    if (line) line.textContent = me.line;
    if (pic) pic.src = me.photo;
  }
  function routes() {
    var more = [
      { href: sub('chat.html'), icon: 'fa-comments', label: 'Chat', tone: 'sky', match: ['chat.html'] },
      { href: sub('spotlight.html'), icon: 'fa-trophy', label: 'Spotlight', tone: 'gold', match: ['spotlight.html'] },
      { href: sub('trending.html'), icon: 'fa-fire', label: 'Trending', tone: 'ember', match: ['trending.html'] },
      { href: sub('photos.html'), icon: 'fa-camera', label: 'Photos', tone: 'teal', match: ['photos.html'] },
      { href: sub('videos.html'), icon: 'fa-play', label: 'Studio', tone: 'navy', match: ['videos.html'] },
      { href: sub('polls.html'), icon: 'fa-square-poll-vertical', label: 'Polls', tone: 'leaf', match: ['polls.html'] },
      { href: sub('memories.html'), icon: 'fa-clock-rotate-left', label: 'Memories', tone: 'lilac', match: ['memories.html'] },
      { href: sub('about.html'), icon: 'fa-graduation-cap', label: 'About', tone: 'navy', match: ['about.html'] },
      { href: sub('contact.html'), icon: 'fa-envelope', label: 'Contact', tone: 'cyan', match: ['contact.html', 'contat.html'] },
      { href: sub('settings.html'), icon: 'fa-gear', label: 'Settings', tone: 'slate', match: ['settings.html'] }
    ];
    if (isAdmin()) more.push({ href: sub('admin.html'), icon: 'fa-user-shield', label: 'Staff', tone: 'gold', match: ['admin.html'] });
    return {
      PRIMARY: [
        { href: homeHref(), icon: 'fa-house', label: 'Home', match: ['index.html', ''] },
        { href: sub('buzz.html'), icon: 'fa-bolt', label: 'Buzz', match: ['buzz.html', 'clips.html', 'shorts.html'] },
        { href: sub('gallery.html'), icon: 'fa-images', label: 'Gallery', match: ['gallery.html'] }
      ],
      MORE: more
    };
  }
  function isActive(item) {
    var file = currentFile();
    if (file === 'index.html' || file === '') return item.match.indexOf('index.html') !== -1 || item.match.indexOf('') !== -1;
    return item.match.indexOf(file) !== -1;
  }
  function closeMore() {
    var sheet = document.getElementById('moreSheet');
    var backdrop = document.getElementById('moreBackdrop');
    if (sheet) sheet.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    document.body.classList.remove('more-open');
  }
  function openMore() {
    fillMoreMe();
    var sheet = document.getElementById('moreSheet');
    var backdrop = document.getElementById('moreBackdrop');
    if (sheet) sheet.classList.add('open');
    if (backdrop) backdrop.classList.add('open');
    document.body.classList.add('more-open');
  }
  function toggleMore() {
    var sheet = document.getElementById('moreSheet');
    if (sheet && sheet.classList.contains('open')) closeMore();
    else openMore();
  }
  function swipeTabs() {
    var items = [
      { tab: 'home', href: homeHref(), icon: 'fa-house', label: 'Home' },
      { tab: 'buzz', href: sub('buzz.html'), icon: 'fa-bolt', label: 'Vibe' },
      { tab: 'gallery', href: sub('gallery.html'), icon: 'fa-images', label: 'Gallery' },
      { tab: 'photos', href: sub('photos.html'), icon: 'fa-camera', label: 'Photos' },
      { tab: 'videos', href: sub('videos.html'), icon: 'fa-play', label: 'Studio' },
      { tab: 'trending', href: sub('trending.html'), icon: 'fa-fire', label: 'Trending' },
      { tab: 'chat', href: sub('chat.html'), icon: 'fa-comments', label: 'Chat' },
      { tab: 'spotlight', href: sub('spotlight.html'), icon: 'fa-trophy', label: 'Spotlight' },
      { tab: 'events', href: sub('events.html'), icon: 'fa-calendar-days', label: 'Events' },
      { tab: 'polls', href: sub('polls.html'), icon: 'fa-square-poll-vertical', label: 'Polls' },
      { tab: 'memories', href: sub('memories.html'), icon: 'fa-clock-rotate-left', label: 'Memories' },
      { tab: 'saved', href: sub('saved.html'), icon: 'fa-bookmark', label: 'Saved' },
      { tab: 'search', href: sub('search.html'), icon: 'fa-magnifying-glass', label: 'Search' },
      { tab: 'about', href: sub('about.html'), icon: 'fa-graduation-cap', label: 'About' },
      { tab: 'contact', href: sub('contact.html'), icon: 'fa-envelope', label: 'Contact' },
      { tab: 'settings', href: sub('settings.html'), icon: 'fa-gear', label: 'Settings' }
    ];
    if (isAdmin()) items.push({ tab: 'admin', href: sub('admin.html'), icon: 'fa-user-shield', label: 'Staff' });
    return items;
  }
  function tabMatches(tab, file) {
    var p = (location.pathname || '').replace(/\/+$/, '');
    if (tab === 'home') return file === 'index.html' || file === '' || p === '' || p === '/';
    if (tab === 'buzz') return file === 'buzz.html' || file === 'clips.html' || file === 'shorts.html' || /^\/(vibe|buzz|clips|shorts)$/i.test(p);
    if (tab === 'contact') return file === 'contact.html' || file === 'contat.html' || /^\/contat?$/i.test(p);
    return file === tab + '.html' || p.toLowerCase() === '/' + tab;
  }
  function centerActiveTab(activeLink) {
    if (!activeLink) return;
    var rail = activeLink.closest && activeLink.closest('.tabbar-rail');
    if (!rail) rail = activeLink.parentElement;
    if (!rail || rail.scrollWidth <= rail.clientWidth + 1) return;
    var reduced = false;
    try { reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    try {
      var railRect = rail.getBoundingClientRect();
      var linkRect = activeLink.getBoundingClientRect();
      var targetLeft = rail.scrollLeft + (linkRect.left - railRect.left) - ((railRect.width - linkRect.width) / 2);
      var maxLeft = Math.max(0, rail.scrollWidth - rail.clientWidth);
      targetLeft = Math.max(0, Math.min(maxLeft, targetLeft));
      if (typeof rail.scrollTo === 'function') {
        rail.scrollTo({ left: targetLeft, behavior: reduced ? 'auto' : 'smooth' });
      } else {
        rail.scrollLeft = targetLeft;
      }
    } catch (e) {}
  }
  function routeKeyFromHref(href) {
    var raw = String(href || '').trim();
    if (!raw || raw.charAt(0) === '#') return '';
    try {
      var u = new URL(raw, location.href);
      if (u.origin !== location.origin) return '';
      raw = u.pathname;
    } catch (e) {}
    if (window.HshsPaths && typeof window.HshsPaths.key === 'function') {
      return window.HshsPaths.key(raw);
    }
    var seg = raw.split('?')[0].split('#')[0].replace(/\/+$/, '').split('/').pop() || 'home';
    seg = seg.toLowerCase().replace(/\.html$/, '');
    return ALIAS[seg] || seg || 'home';
  }
  function markActive() {
    var file = currentFile();
    var currentKey = routeKeyFromHref(location.pathname || '/');
    var activeLink = null;
    document.querySelectorAll('.mobile-tabbar a[data-tab]').forEach(function (a) {
      var tab = a.getAttribute('data-tab');
      if (!tab || tab === 'upload') return;
      var on = tabMatches(tab, file) || (routeKeyFromHref(a.getAttribute('href')) === currentKey && currentKey !== '');
      a.classList.toggle('active', on);
      if (on) {
        a.setAttribute('aria-current', 'page');
        activeLink = a;
      } else {
        a.removeAttribute('aria-current');
      }
    });
    if (activeLink) centerActiveTab(activeLink);
    document.querySelectorAll('.navbar .nav-link, .more-grid a').forEach(function (a) {
      var linkKey = routeKeyFromHref(a.getAttribute('href'));
      var on = !!(linkKey && linkKey === currentKey);
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
  window.__hshsMarkActive = markActive;
  function rebuildMoreGrid() {
    var grid = document.querySelector('#moreSheet .more-grid');
    if (!grid) return;
    grid.innerHTML = routes().MORE.map(function (item) {
      return '<a href="' + item.href + '" data-tone="' + item.tone + '" class="' + (isActive(item) ? 'active' : '') + '"><span class="ico"><i class="fas ' + item.icon + '"></i></span><span>' + item.label + '</span></a>';
    }).join('');
  }
  var TAB_ICO = {
    home: '<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.2 3.5 10.2V20a1.2 1.2 0 0 0 1.2 1.2H9.2V14h5.6v7.2h4.5A1.2 1.2 0 0 0 20.5 20V10.2L12 3.2z"/></svg>',
    vibe: '<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.2" y="8" width="3.2" height="8" rx="1.6" fill="currentColor"/><rect x="11.4" y="5" width="3.2" height="14" rx="1.6" fill="currentColor"/><circle cx="18.6" cy="5.2" r="1.6" fill="currentColor"/></svg>',
    gallery: '<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="M4.5 17.5 10 12.5l3.2 3 2.3-2.2 4 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cloud: '<svg class="tab-cloud" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 18.2h10.2a4 4 0 0 0 .35-8 5.4 5.4 0 0 0-10.4 1.5A3.5 3.5 0 0 0 7 18.2z"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M12 16.2V9.2m0 0-2.3 2.3M12 9.2l2.3 2.3"/></svg>',
    profile: '<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.2" r="4" fill="currentColor"/><path fill="currentColor" d="M4.5 19.6c.8-3.6 3.7-5.8 7.5-5.8s6.7 2.2 7.5 5.8c.1.5-.3.9-.8.9H5.3c-.5 0-.9-.4-.8-.9z"/></svg>'
  };
  function tabIconMarkup(item) {
    if (item.tab === 'home') return TAB_ICO.home;
    if (item.tab === 'buzz') return TAB_ICO.vibe;
    if (item.tab === 'gallery') return TAB_ICO.gallery;
    return '<i class="fas ' + item.icon + ' tab-fa" aria-hidden="true"></i>';
  }
  function buildBar() {
    if (document.querySelector('.mobile-tabbar')) return;
    document.body.classList.add('has-mobile-shell', 'hshs-nav-slim');
    var file = currentFile();
    var bar = document.createElement('nav');
    bar.className = 'mobile-tabbar is-swipeable';
    bar.setAttribute('aria-label', 'Pages');
    var railHtml = swipeTabs().map(function (item) {
      var on = tabMatches(item.tab, file);
      return '<a href="' + item.href + '" class="' + (on ? 'active' : '') + '" data-tab="' + item.tab + '" aria-label="' + item.label + '"' + (on ? ' aria-current="page"' : '') + '>' +
        tabIconMarkup(item) +
        '<span class="tab-label">' + item.label + '</span>' +
        '</a>';
    }).join('');
    bar.innerHTML =
      '<div class="tabbar-rail" role="list">' + railHtml + '</div>' +
      '<div class="tabbar-post-slot">' +
      '<button type="button" class="tab-upload" data-tab="upload" id="openUploadStudio" aria-label="Post"><span class="tab-upload-btn">' + TAB_ICO.cloud + '</span><span class="tab-label">Post</span></button>' +
      '</div>';
    var backdrop = document.createElement('div');
    backdrop.className = 'more-backdrop';
    backdrop.id = 'moreBackdrop';
    var sheet = document.createElement('aside');
    sheet.className = 'more-sheet';
    sheet.id = 'moreSheet';
    sheet.innerHTML =
      '<div class="more-handle" aria-hidden="true"></div>' +
      '<button type="button" class="more-close" id="closeMoreSheet" aria-label="Close">×</button>' +
      '<a class="more-me" href="' + sub('profile.html') + '" id="moreMeCard">' +
      '<img class="more-me-pic" id="moreMePic" alt="Your profile">' +
      '<span class="more-me-copy"><strong id="moreMeName">Guest student</strong>' +
      '<small id="moreMeLine">Student · Hawthorne Scribner</small></span>' +
      '<span class="more-me-go">View profile</span></a>' +
      '<p class="more-kicker">All pages</p><div class="more-grid"></div>';
    document.body.appendChild(bar);
    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);
    rebuildMoreGrid();
    fillMoreMe();
    document.getElementById('openUploadStudio').addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      closeMore();
      openUpload();
    });
    // More sheet remains available via other entry points if needed; primary last tab is Profile.
    document.getElementById('closeMoreSheet').addEventListener('click', function (e) {
      e.preventDefault();
      closeMore();
    });
    backdrop.addEventListener('click', closeMore);
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('.more-grid a') || e.target.closest('.more-me')) closeMore();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMore(); });
  }
  var uploadToastTimer = null;
  function showUploadToast(message) {
    var toast = document.getElementById('hshs-upload-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'hshs-upload-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 86px);transform:translateX(-50%);z-index:2147483000;max-width:calc(100vw - 32px);padding:11px 16px;border:1px solid var(--p-line);border-radius:14px;background:var(--p-surface);color:var(--p-mist);font:700 13px/1.35 system-ui,sans-serif;box-shadow:0 8px 28px color-mix(in srgb,var(--p-bg) 45%,transparent);text-align:center;pointer-events:none';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.display = 'block';
    if (uploadToastTimer) clearTimeout(uploadToastTimer);
    uploadToastTimer = setTimeout(function () {
      toast.style.display = 'none';
      uploadToastTimer = null;
    }, 2500);
  }

  function withTimeout(promise, ms, message) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error(message)); }, ms);
      })
    ]);
  }
  function uploadUrlForCurrentPage() {
    var dest = typeof window.__hshsUploadDestinationFromPath === 'function'
      ? window.__hshsUploadDestinationFromPath(location.pathname)
      : null;
    if (!dest) {
      var key = pageName(location.href);
      var map = { gallery: 'gallery', photos: 'photos', videos: 'buzz', buzz: 'vibe', spotlight: 'spotlight', memories: 'memories', trending: 'trending' };
      dest = map[key] || '';
    }
    return dest ? '/upload?from=' + encodeURIComponent(dest) : '/upload';
  }

  function openUpload() {
    location.assign(uploadUrlForCurrentPage());
  }

  function ensurePopCss() {
    if (document.getElementById('hshs-tpl-pop')) return;
    var st = document.createElement('style');
    st.id = 'hshs-tpl-pop';
    st.textContent = '#hshs-page.hshs-pop > :not(.hshs-load-skel){animation:hshs-pop-in 220ms ease}@media (prefers-reduced-motion:reduce){#hshs-page.hshs-pop > :not(.hshs-load-skel){animation:none}}';
    document.head.appendChild(st);
  }
  function loadScript(src, id) {
    return new Promise(function (resolve, reject) {
      if (id && loadedScripts[id]) return resolve();
      var existing = id && document.getElementById(id);
      if (existing && existing.dataset && existing.dataset.hshsLoadState === 'loaded') {
        loadedScripts[id] = 1;
        return resolve();
      }
      if (existing && existing.dataset && existing.dataset.hshsLoadState === 'error') {
        return reject(new Error('Failed to load ' + src));
      }
      var script = existing || document.createElement('script');
      var settled = false;
      var timer = setTimeout(function () {
        finish(new Error('Timed out loading ' + src));
      }, 8000);
      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.removeEventListener('load', onLoad);
        script.removeEventListener('error', onError);
        if (error) {
          if (script.dataset) script.dataset.hshsLoadState = 'error';
          if (script.parentNode) script.parentNode.removeChild(script);
          reject(error);
        } else {
          loadedScripts[id || src] = 1;
          if (script.dataset) script.dataset.hshsLoadState = 'loaded';
          resolve();
        }
      }
      function onLoad() { finish(); }
      function onError() { finish(new Error('Failed to load ' + src)); }
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      if (!existing) {
        if (id) script.id = id;
        script.src = src;
        script.async = false;
        document.head.appendChild(script);
      }
    });
  }
  function loadCss(file) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; resolve(); } }, 6000);
      function finish(error, element) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else {
          if (element && element.dataset) element.dataset.hshsLoadState = 'loaded';
          resolve();
        }
      }
      var href = cssBase() + file;
      var links = document.querySelectorAll('link[rel="stylesheet"]');
      for (var i = 0; i < links.length; i++) {
        var existing = links[i];
        if ((existing.getAttribute('href') || '').indexOf(file) === -1) continue;
        if (existing.dataset && existing.dataset.hshsLoadState === 'loaded') return finish(null, existing);
        if (existing.dataset && existing.dataset.hshsLoadState === 'error') return finish(new Error('Failed to load stylesheet ' + file));
        if (existing.sheet) return finish(null, existing);
        existing.addEventListener('load', function () { finish(null, existing); }, { once: true });
        existing.addEventListener('error', function () {
          if (existing.dataset) existing.dataset.hshsLoadState = 'error';
          finish(new Error('Failed to load stylesheet ' + file));
        }, { once: true });
        return;
      }
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href + (href.indexOf('?') === -1 ? '?' : '&') + 'v=' + VER;
      link.onload = function () { finish(null, link); };
      link.onerror = function () {
        if (link.dataset) link.dataset.hshsLoadState = 'error';
        finish(new Error('Failed to load stylesheet ' + file));
      };
      document.head.appendChild(link);
    });
  }
  function rootEl() {
    var root = document.getElementById('hshs-page');
    if (root) return root;
    root = document.createElement('div');
    root.id = 'hshs-page';
    document.body.appendChild(root);
    return root;
  }
  function popIn(root) {
    root.classList.remove('hshs-pop');
    void root.offsetWidth;
    root.classList.add('hshs-pop');
    document.documentElement.classList.remove('hshs-booting');
    document.documentElement.classList.add('hshs-ready');
    window.__hshsBootDone = true;
    var boot = document.getElementById('hshs-boot');
    if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    var sk = root.querySelector('.hshs-load-skel');
    if (sk && sk.parentNode) {
      sk.classList.add('is-leaving');
      sk.setAttribute('aria-hidden', 'true');
      setTimeout(function () { if (sk && sk.parentNode) sk.parentNode.removeChild(sk); }, 160);
    }
    root.classList.remove('hshs-skeleton-active');
    root.removeAttribute('aria-busy');
  }
  function clearBindFlags(root) {
    if (!root || !root.dataset) return;
    Object.keys(root.dataset).forEach(function (k) { delete root.dataset[k]; });
  }
  async function ensureTemplate(name) {
    if (window.HshsTemplates && window.HshsTemplates[name]) return window.HshsTemplates[name];
    await loadScript(jsBase() + 'core/templates/' + name + '.js?v=' + (name === 'gallery' ? '261203ui2' : name === 'more' ? '261125morefix1' : VER), 'hshs-tpl-' + name);
    return window.HshsTemplates && window.HshsTemplates[name];
  }
  async function ensurePageScript(name) {
    if (name === 'chat') {
      await loadScript(jsBase() + 'hshs-chat-ui.js?v=' + VER, 'hshs-chat-ui');
      await loadScript(jsBase() + 'hshs-chat-wire.js?v=' + VER, 'hshs-chat-wire');
      if (!window.HshsChatLive) await import(jsBase() + 'hshs-chat-live.js?v=' + VER);
    }
    await loadScript(jsBase() + 'pages/' + name + '.js?v=' + (name === 'gallery' ? '261203ui2' : VER), 'hshs-page-mod-' + name);
  }
  var navSeq = 0;
  async function navigate(url, fromHistory) {
    var seq = ++navSeq;
    var next;
    try { next = canonicalize(url); } catch (e) { location.href = url; return; }
    if (next.origin !== location.origin) { location.href = next.href; return; }
    if (next.hash === '#more') { toggleMore(); return; }
    var name = pageName(next.href);
    if (HARD[name]) { location.assign(next.href); return; }
    closeMore();
    var root = rootEl();
    try {
      if (window.HshsSkeleton && window.HshsSkeleton.insert) window.HshsSkeleton.insert(root, name);
    } catch (e) { location.assign(next.href); return; }
    var tpl;
    try { tpl = await ensureTemplate(name); }
    catch (e) { if (seq === navSeq) location.assign(next.href); return; }
    if (seq !== navSeq) return;
    if (!tpl) { location.assign(next.href); return; }
    if (!fromHistory) history.pushState({ url: next.href, page: name }, '', next.href);
    document.documentElement.setAttribute('data-hshs-page', name);
    document.body.classList.toggle('vibe-watching', name === 'buzz');
    clearBindFlags(root);
    window.__hshsHomeMounted = false;
    window.__hshsRevealQueued = false;
    var css = PAGE_CSS[name] || [];
    try { await Promise.all(css.map(loadCss)); }
    catch (e) { if (seq === navSeq) location.assign(next.href); return; }
    if (seq !== navSeq) return;
    try { await loadCss('hshs-world-redesign.css'); }
    catch (e) { if (seq === navSeq) location.assign(next.href); return; }
    if (seq !== navSeq) return;
    try {
      if (window.HshsRender && window.HshsRender.mountHTML) window.HshsRender.mountHTML(root, tpl);
      else root.innerHTML = tpl;
    } catch (e) { if (seq === navSeq) location.assign(next.href); return; }
    document.title = TITLES[name] || 'HSHS World';
    fixLinks(document);
    rebuildMoreGrid();
    markActive();
    window.scrollTo(0, 0);
    try { await ensurePageScript(name); }
    catch (e) { if (seq === navSeq) location.assign(next.href); return; }
    if (seq !== navSeq) return;
    document.dispatchEvent(new CustomEvent('hshs:page', { detail: { page: name, url: next.href } }));
    // The page shell is revealed only after its page controller has loaded and received the route event.
    // Independently managed section/card skeletons remain in place until their own data or media settles.
    popIn(root);
    if (window.HshsRoute && window.HshsRoute.reveal) window.HshsRoute.reveal();
    document.title = TITLES[name] || 'HSHS World';
    fixLinks(document);
  }

  function isAppLink(anchor) {
    if (!anchor || !anchor.getAttribute) return false;
    if (anchor.target === '_blank') return false;
    var raw = anchor.getAttribute('href') || '';
    if (!raw || raw.indexOf('mailto:') === 0 || raw.indexOf('tel:') === 0) return false;
    if (raw === '#more') return true;
    if (raw.charAt(0) === '#') return false;
    var next;
    try { next = new URL(anchor.href, location.href); } catch (e) { return false; }
    if (next.origin !== location.origin) return false;
    var file = (next.pathname.split('/').pop() || '').toLowerCase();
    if (file && file.indexOf('.') !== -1 && !/\.html$/i.test(file)) return false;
    return true;
  }

  document.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!isAppLink(a)) return;
    var raw = a.getAttribute('href') || '';
    if (raw === '#more') {
      e.preventDefault();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      toggleMore();
      return;
    }
    var name = pageName(a.href);
    if (HARD[name]) return;
    e.preventDefault();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    navigate(a.href).catch(function () { location.assign(a.href); });
  }, true);

  // Boot
  function boot() {
    ensurePopCss();
    buildBar();
    fixLinks(document);
    markActive();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
  window.__hshsNavigate = navigate;
  window.addEventListener('popstate', function () {
    navigate(location.href, true).catch(function () { location.assign(location.href); });
  });
  document.addEventListener('hshs:page', markActive);
})();

