/* HSHS World — Self-contained Admin Control Room
 * Zero external raw-GitHub scripts. Enforces server-verified admin auth on every write.
 */
(function (g) {
  'use strict';

  var PALETTES = [
    { id: 'amethyst', name: 'Amethyst', bg: '#24103D', glow: '#7C5CFF' },
    { id: 'royal-sapphire', name: 'Royal Sapphire', bg: '#091747', glow: '#3B82F6' },
    { id: 'midnight-emerald', name: 'Emerald', bg: '#071D16', glow: '#2E7D5B' },
    { id: 'teal-ocean', name: 'Teal Ocean', bg: '#062C30', glow: '#2ED4C7' },
    { id: 'arctic-ice', name: 'Arctic Ice', bg: '#0B2A3D', glow: '#4DB6D6' },
    { id: 'sunset-coral', name: 'Sunset Coral', bg: '#351016', glow: '#FF806A' },
    { id: 'burnt-copper', name: 'Burnt Copper', bg: '#3B1F0E', glow: '#D2693C' },
    { id: 'champagne-gold', name: 'Gold', bg: '#2E1A05', glow: '#D1A450' },
    { id: 'dusty-rose', name: 'Dusty Rose', bg: '#381A27', glow: '#C27C92' },
    { id: 'cyber-lime', name: 'Cyber Lime', bg: '#0B1405', glow: '#8FD728' }
  ];

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function safeUrl(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (s.charAt(0) === '/' && s.charAt(1) !== '/' && s.indexOf('\\') === -1) return s;
    try {
      var u = new URL(s);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    } catch (e) {}
    return '';
  }

  function $(id) { return document.getElementById(id); }

  function setFeedback(id, msg, isError) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('is-error', !!isError);
    el.classList.toggle('is-success', !!msg && !isError);
  }

  function toast(msg, kind) {
    var stack = $('adminToastStack');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'admin-toast' + (kind === 'error' ? ' is-error' : kind === 'success' ? ' is-success' : '');
    el.textContent = String(msg || '');
    stack.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 220);
    }, 3200);
  }

  function confirmAction(message, confirmLabel) {
    return new Promise(function (resolve) {
      var old = $('adminConfirmModal');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'adminConfirmModal';
      wrap.className = 'admin-confirm-backdrop';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.innerHTML =
        '<div class="admin-confirm-card">' +
          '<p class="admin-confirm-msg">' + esc(message) + '</p>' +
          '<div class="admin-confirm-actions">' +
            '<button type="button" class="admin-btn admin-btn-quiet" data-confirm-no>Cancel</button>' +
            '<button type="button" class="admin-btn admin-btn-danger" data-confirm-yes>' + esc(confirmLabel || 'Confirm') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(wrap);
      function done(val) {
        document.removeEventListener('keydown', onKey);
        wrap.remove();
        resolve(val);
      }
      function onKey(e) { if (e.key === 'Escape') done(false); }
      document.addEventListener('keydown', onKey);
      wrap.addEventListener('click', function (e) {
        if (e.target === wrap || e.target.closest('[data-confirm-no]')) done(false);
        else if (e.target.closest('[data-confirm-yes]')) done(true);
      });
      var yesBtn = wrap.querySelector('[data-confirm-yes]');
      if (yesBtn) yesBtn.focus();
    });
  }

  g.HshsAdminUI = { toast: toast, confirm: confirmAction, esc: esc, safeUrl: safeUrl };

  function AdminDashboard() {
    this.isAdmin = false;
    this.workerOnline = false;
    this.apiOnline = false;
    this.items = [];
    this.events = [];
    this.official = [];
    this.reports = [];
    this.slots = [];
    this.heroSlides = [];
    this.siteConfig = null;
    this.activeTab = 'overview';
  }

  AdminDashboard.prototype.waitForAdminApi = function () {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function check() {
        if (g.adminApi && typeof g.adminApi.me === 'function') return resolve(true);
        if (g.__hshsAdminApiLoadError) return resolve(false);
        if (Date.now() - started >= 8000) return resolve(false);
        setTimeout(check, 50);
      })();
    });
  };

  AdminDashboard.prototype.getToken = async function () {
    var user = g.hshsAuthUser || (g.auth && g.auth.currentUser) || null;
    if (!user || !user.getIdToken) throw new Error('Not signed in');
    return user.getIdToken();
  };

  AdminDashboard.prototype.showLock = function (title, body, showRetry) {
    var panels = $('adminPanels');
    var lock = $('adminLock');
    if (panels) panels.hidden = true;
    if (!lock) return;
    lock.hidden = false;
    lock.innerHTML =
      '<div class="admin-lock-card">' +
        '<div class="admin-lock-icon"><i class="fa-solid fa-lock"></i></div>' +
        '<h1>' + esc(title) + '</h1>' +
        '<p class="admin-muted">' + esc(body) + '</p>' +
        '<div class="admin-lock-actions">' +
          (showRetry ? '<button type="button" class="admin-btn admin-btn-primary" id="adminRetryAuth"><i class="fa-solid fa-rotate"></i> Retry</button>' : '') +
          '<a class="admin-btn admin-btn-quiet" href="/login/?next=%2Fadmin%2F">Sign in</a>' +
          '<a class="admin-btn admin-btn-quiet" href="/">Back home</a>' +
        '</div>' +
      '</div>';
    var retry = $('adminRetryAuth');
    if (retry) retry.addEventListener('click', function () { g.location.reload(); });
  };

  AdminDashboard.prototype.updateServiceNotice = function (messages) {
    var el = $('adminServiceNotice');
    if (!el) return;
    if (!messages || !messages.length) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i> <span>' + esc(messages.join(' · ')) + '</span>';
  };

  AdminDashboard.prototype.init = async function () {
    var panels = $('adminPanels');
    var lock = $('adminLock');
    var user = g.hshsAuthUser || (g.auth && g.auth.currentUser) || null;
    if (!user) {
      this.showLock('Sign in required', 'Sign in with your verified administrator account to open the HSHS World Control Room.', false);
      return;
    }

    var notes = [];
    var verifiedAdmin = false;
    var hardDenied = false;
    var denialMessage = '';

    await this.waitForAdminApi();
    if (g.adminApi && typeof g.adminApi.me === 'function') {
      try {
        var me = await g.adminApi.me();
        if (me && me.admin === true) {
          verifiedAdmin = true;
          this.workerOnline = true;
        } else {
          hardDenied = true;
          denialMessage = 'The Admin Worker did not confirm administrator access.';
        }
      } catch (err) {
        if (err && (err.status === 401 || err.status === 403)) {
          hardDenied = true;
          denialMessage = err.status === 403
            ? 'Your account (' + (user.email || 'signed in') + ') is not authorized as an administrator.'
            : 'Your sign-in session could not be verified. Please sign in again.';
        } else {
          notes.push('Admin Worker offline or unreachable in this environment');
        }
      }
    } else {
      notes.push('Admin Worker client unavailable');
    }

    // Fallback check against signed Firebase custom claim if Worker is unreachable (never overrides an explicit 401/403).
    if (!verifiedAdmin && !hardDenied && user.getIdTokenResult) {
      try {
        var tokenResult = await user.getIdTokenResult(false);
        if (tokenResult && tokenResult.claims && tokenResult.claims.admin === true && tokenResult.claims.email_verified !== false) {
          verifiedAdmin = true;
        }
      } catch (e) {}
    }

    if (hardDenied) {
      this.isAdmin = false;
      this.showLock('Administrator access required', denialMessage, false);
      return;
    }

    if (!verifiedAdmin) {
      this.isAdmin = false;
      this.showLock(
        'Could not verify admin access',
        'Signed in as ' + (user.email || 'current user') + '. Ensure this account has the admin claim and verified email, or that the Admin Worker allows this origin.',
        true
      );
      return;
    }

    this.isAdmin = true;
    if (lock) lock.hidden = true;
    if (panels) panels.hidden = false;
    var greet = $('adminGreeting');
    if (greet && user.displayName) {
      greet.textContent = 'Welcome, ' + String(user.displayName).split(' ')[0];
    }

    this.bindNavigation();
    this.bindSiteConfig();
    this.bindHeroSlides();
    this.bindCreateForm();
    this.bindFeaturedControls();
    this.bindEventForm();
    this.bindOfficialControls();
    this.bindReportsControls();
    this.bindSlotsControls();

    var refreshBtn = $('adminRefresh');
    var self = this;
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        self.loadAll();
        toast('Refreshing dashboard…');
      });
    }

    this.updateServiceNotice(notes);
    await this.loadAll();
  };

  AdminDashboard.prototype.selectTab = function (tabId) {
    var nav = $('adminNav');
    var panels = $('adminPanels');
    if (!panels) return;
    var valid = panels.querySelector('[data-admin-pane="' + tabId + '"]');
    if (!valid) tabId = 'overview';
    this.activeTab = tabId;
    panels.dataset.workspace = tabId;
    if (nav) {
      var activeBtn = null;
      nav.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
        var on = btn.dataset.adminTab === tabId;
        btn.setAttribute('aria-selected', String(on));
        btn.classList.toggle('is-active', on);
        if (on) {
          btn.setAttribute('aria-current', 'page');
          activeBtn = btn;
        } else {
          btn.removeAttribute('aria-current');
        }
      });
      if (activeBtn && nav.scrollWidth > nav.clientWidth + 1) {
        var nr = nav.getBoundingClientRect();
        var br = activeBtn.getBoundingClientRect();
        var left = Math.max(0, Math.min(nav.scrollWidth - nav.clientWidth, nav.scrollLeft + (br.left - nr.left) - ((nr.width - br.width) / 2)));
        try { nav.scrollTo({ left: left, behavior: 'smooth' }); } catch (e) { nav.scrollLeft = left; }
      }
    }
    panels.querySelectorAll('[data-admin-pane]').forEach(function (pane) {
      pane.hidden = pane.dataset.adminPane !== tabId;
    });
    try { history.replaceState(null, '', '#tab=' + encodeURIComponent(tabId)); } catch (e) {}
  };

  AdminDashboard.prototype.bindNavigation = function () {
    var self = this;
    var panels = $('adminPanels');
    if (!panels) return;
    panels.addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-admin-tab]');
      if (tabBtn) {
        self.selectTab(tabBtn.dataset.adminTab);
        return;
      }
      var jumpBtn = e.target.closest('[data-admin-jump]');
      if (jumpBtn) {
        self.selectTab(jumpBtn.dataset.adminJump);
        panels.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    var hashMatch = String(location.hash || '').match(/tab=([a-z]+)/i);
    this.selectTab(hashMatch ? hashMatch[1].toLowerCase() : 'overview');
  };

  /* ---------------- DATA LOADING ---------------- */
  AdminDashboard.prototype.loadAll = async function () {
    var notices = [];
    if (!this.workerOnline) notices.push('Admin Worker offline — publishing, uploads, and moderation require Worker access');

    await Promise.all([
      this.loadSiteConfig(),
      this.loadContent(),
      this.loadEvents(),
      this.loadOfficial(),
      this.loadReports(),
      this.loadSlots(notices),
      this.loadHeroSlides()
    ]);

    this.updateStats();
    this.updateServiceNotice(notices);
  };

  AdminDashboard.prototype.loadContent = async function () {
    var sb = g.supabase;
    if (!sb) {
      this.items = [];
      this.renderRecentItems();
      return;
    }
    try {
      var res = await Promise.all([
        sb.from('posts').select('id,title,description,image_url,thumbnail_url,featured,category,class_tag,created_at,type').order('created_at', { ascending: false }).limit(40),
        sb.from('photos').select('id,title,description,image_url,thumbnail_url,featured,category,created_at').order('created_at', { ascending: false }).limit(40),
        sb.from('videos').select('id,title,description,thumbnail_url,image_url,featured,category,created_at').order('created_at', { ascending: false }).limit(40)
      ]);
      var all = [];
      ['posts', 'photos', 'videos'].forEach(function (col, idx) {
        var rows = (res[idx] && res[idx].data) || [];
        rows.forEach(function (row) {
          all.push(Object.assign({}, row, { _col: col }));
        });
      });
      all.sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
      this.items = all;
      this.counts = {
        posts: (res[0] && res[0].data ? res[0].data.length : 0),
        photos: (res[1] && res[1].data ? res[1].data.length : 0),
        videos: (res[2] && res[2].data ? res[2].data.length : 0)
      };
    } catch (err) {
      console.warn('[admin] content load failed:', err && err.message);
      this.items = [];
    }
    this.renderRecentItems();
  };

  AdminDashboard.prototype.loadEvents = async function () {
    var sb = g.supabase;
    if (!sb) { this.events = []; this.renderEvents(); return; }
    try {
      var out = await sb.from('events').select('*').order('date', { ascending: true }).limit(100);
      if (out.error) throw out.error;
      this.events = out.data || [];
    } catch (err) {
      this.events = [];
    }
    this.renderEvents();
  };

  AdminDashboard.prototype.loadOfficial = async function () {
    var host = $('officialList');
    if (!this.workerOnline || !g.adminApi || !g.adminApi.listPosts) {
      this.official = [];
      if (host) host.innerHTML = '<div class="admin-empty">Connect Admin Worker to manage official posts.</div>';
      return;
    }
    try {
      var res = await g.adminApi.listPosts();
      this.official = Array.isArray(res) ? res : (res && res.posts) || [];
    } catch (err) {
      this.official = [];
    }
    this.renderOfficial();
  };

  AdminDashboard.prototype.loadReports = async function () {
    var host = $('reportsList');
    if (!this.workerOnline || !g.adminApi || !g.adminApi.listReports) {
      this.reports = [];
      if (host) host.innerHTML = '<div class="admin-empty">Connect Admin Worker to review community reports.</div>';
      return;
    }
    try {
      var res = await g.adminApi.listReports();
      this.reports = Array.isArray(res) ? res : (res && res.reports) || [];
    } catch (err) {
      this.reports = [];
    }
    this.renderReports();
  };

  AdminDashboard.prototype.loadSlots = async function (notices) {
    var host = $('adminSlotsList');
    try {
      var token = await this.getToken();
      var res = await fetch('/api/admin/media', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } });
      if (!res.ok) {
        if (notices && res.status >= 500) notices.push('Server slot & global config routes need SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and FIREBASE_SERVICE_ACCOUNT');
        if (host) host.innerHTML = '<div class="admin-empty">Media slot editing requires server database secrets. You can still preview site theme and hero settings locally.</div>';
        return;
      }
      var data = await res.json();
      this.apiOnline = true;
      this.slots = data.slots || [];
      this.renderSlots();
    } catch (err) {
      if (host) host.innerHTML = '<div class="admin-empty">Slots unavailable right now.</div>';
    }
  };

  AdminDashboard.prototype.loadHeroSlides = async function () {
    var host = $('heroSlidesList');
    if (!this.workerOnline || !g.adminApi || !g.adminApi.getHomeHero) {
      if (host) host.innerHTML = '<div class="admin-empty">Connect Admin Worker to manage uploaded Hero slides.</div>';
      return;
    }
    try {
      var res = await g.adminApi.getHomeHero();
      this.heroSlides = Array.isArray(res && res.slides) ? res.slides : [];
      this.renderHeroSlides();
    } catch (err) {
      if (host) host.innerHTML = '<div class="admin-empty">' + esc(err && err.message || 'Hero slides unavailable.') + '</div>';
    }
  };

  AdminDashboard.prototype.updateStats = function () {
    var c = this.counts || { posts: 0, photos: 0, videos: 0 };
    if ($('adminPostCount')) $('adminPostCount').textContent = String(c.posts);
    if ($('adminPhotoCount')) $('adminPhotoCount').textContent = String(c.photos);
    if ($('adminVideoCount')) $('adminVideoCount').textContent = String(c.videos);
    if ($('adminEventCount')) $('adminEventCount').textContent = String(this.events.length);
    if ($('adminReportCount')) $('adminReportCount').textContent = String(this.reports.length);
    var badge = $('adminReportBadge');
    if (badge) {
      badge.textContent = String(this.reports.length);
      badge.hidden = this.reports.length === 0;
    }
  };

  /* ---------------- SITE CONFIG STUDIO ---------------- */
  AdminDashboard.prototype.loadSiteConfig = async function () {
    var source = 'defaults';
    var cfg = g.HshsSiteConfig ? g.HshsSiteConfig.get() : null;
    if (g.HshsSiteConfig) {
      var res = await g.HshsSiteConfig.refresh();
      cfg = res && res.config ? res.config : g.HshsSiteConfig.get();
      source = res && res.source || 'defaults';
    }
    this.siteConfig = cfg;
    this.fillSiteConfigForm(cfg, source);
  };

  AdminDashboard.prototype.fillSiteConfigForm = function (cfg, source) {
    if (!cfg) return;
    var badge = $('siteConfigSource');
    if (badge) {
      badge.textContent = source === 'preview' ? 'Local preview active' : source === 'database' ? 'Published globally' : 'Default settings';
      badge.className = 'admin-pill-state is-' + (source === 'preview' ? 'preview' : source === 'database' ? 'live' : 'default');
    }
    var setVal = function (id, v) { var el = $(id); if (el) el.value = v == null ? '' : v; };
    var setChk = function (id, v) { var el = $(id); if (el) el.checked = !!v; };

    var b = cfg.branding || {};
    var t = cfg.theme || {};
    var a = cfg.announcement || {};
    var h = cfg.hero || {};
    var f = cfg.features || {};

    this.renderPaletteGrid(t.palette || 'amethyst');
    setChk('cfgEnableParticles', t.enableParticles !== false);

    setChk('cfgAnnEnabled', a.enabled === true);
    setVal('cfgAnnTone', a.tone || 'info');
    setVal('cfgAnnText', a.text || '');
    setVal('cfgAnnCtaLabel', a.ctaLabel || '');
    setVal('cfgAnnCtaUrl', a.ctaUrl || '');
    this.updateAnnPreview();

    setVal('cfgHeroPill', h.pill || '');
    setVal('cfgHeroTitle', h.title || '');
    setVal('cfgHeroSubtitle', h.subtitle || '');
    setVal('cfgHeroDesc', h.description || '');
    setVal('cfgHeroPrimaryLabel', h.primaryLabel || '');
    setVal('cfgHeroPrimaryUrl', h.primaryUrl || '');
    setVal('cfgHeroSecondaryLabel', h.secondaryLabel || '');
    setVal('cfgHeroSecondaryUrl', h.secondaryUrl || '');

    setVal('cfgSiteName', b.siteName || '');
    setVal('cfgSchoolName', b.schoolName || '');
    setVal('cfgMotto', b.motto || '');
    setVal('cfgEmail', b.email || '');
    setVal('cfgPhone', b.phone || '');
    setVal('cfgAddress', b.address || '');
    setVal('cfgAnniversaryDate', b.anniversaryDate || '');
    setVal('cfgFooterTagline', b.footerTagline || '');

    setChk('cfgFeatComments', f.enableComments !== false);
    setChk('cfgFeatLikes', f.enableLikes !== false);
    setChk('cfgFeatSharing', f.enableSharing !== false);
    setChk('cfgFeatChat', f.enableLiveChat !== false);
    setChk('cfgFeatNominations', f.enableNominations !== false);
    setChk('cfgFeatMaint', f.maintenanceMode === true);
    setVal('cfgMaintMsg', f.maintenanceMessage || '');
  };

  AdminDashboard.prototype.renderPaletteGrid = function (selectedId) {
    var grid = $('adminPaletteGrid');
    if (!grid) return;
    grid.innerHTML = PALETTES.map(function (p) {
      var active = p.id === selectedId;
      return '<button type="button" class="admin-palette-swatch' + (active ? ' is-selected' : '') + '" data-palette-pick="' + esc(p.id) + '" role="radio" aria-checked="' + String(active) + '">' +
        '<span class="swatch-dot" style="background:linear-gradient(135deg,' + esc(p.bg) + ' 42%,' + esc(p.glow) + ')"></span>' +
        '<span>' + esc(p.name) + '</span>' +
      '</button>';
    }).join('');
    this.selectedPalette = selectedId || 'amethyst';
  };

  AdminDashboard.prototype.updateAnnPreview = function () {
    var box = $('cfgAnnPreview');
    if (!box) return;
    var enabled = $('cfgAnnEnabled') && $('cfgAnnEnabled').checked;
    var text = String($('cfgAnnText') && $('cfgAnnText').value || '').trim();
    var tone = String($('cfgAnnTone') && $('cfgAnnTone').value || 'info');
    var cta = String($('cfgAnnCtaLabel') && $('cfgAnnCtaLabel').value || '').trim();
    if (!enabled || !text) { box.hidden = true; return; }
    box.hidden = false;
    box.className = 'admin-banner-preview hshs-site-banner tone-' + tone;
    box.innerHTML = '<i class="fa-solid fa-bullhorn"></i><span class="hshs-site-banner-text">' + esc(text) + '</span>' + (cta ? '<span class="hshs-site-banner-cta">' + esc(cta) + '</span>' : '');
  };

  AdminDashboard.prototype.readSiteConfigForm = function () {
    var v = function (id) { return String($(id) && $(id).value || '').trim(); };
    var c = function (id) { return !!($(id) && $(id).checked); };
    return {
      branding: {
        siteName: v('cfgSiteName'),
        schoolName: v('cfgSchoolName'),
        motto: v('cfgMotto'),
        email: v('cfgEmail'),
        phone: v('cfgPhone'),
        address: v('cfgAddress'),
        anniversaryDate: v('cfgAnniversaryDate'),
        footerTagline: v('cfgFooterTagline')
      },
      theme: {
        palette: this.selectedPalette || 'amethyst',
        enableParticles: c('cfgEnableParticles')
      },
      announcement: {
        enabled: c('cfgAnnEnabled'),
        tone: v('cfgAnnTone') || 'info',
        text: v('cfgAnnText'),
        ctaLabel: v('cfgAnnCtaLabel'),
        ctaUrl: v('cfgAnnCtaUrl')
      },
      hero: {
        pill: v('cfgHeroPill'),
        title: v('cfgHeroTitle'),
        subtitle: v('cfgHeroSubtitle'),
        description: v('cfgHeroDesc'),
        primaryLabel: v('cfgHeroPrimaryLabel'),
        primaryUrl: v('cfgHeroPrimaryUrl'),
        secondaryLabel: v('cfgHeroSecondaryLabel'),
        secondaryUrl: v('cfgHeroSecondaryUrl')
      },
      features: {
        enableComments: c('cfgFeatComments'),
        enableLikes: c('cfgFeatLikes'),
        enableSharing: c('cfgFeatSharing'),
        enableLiveChat: c('cfgFeatChat'),
        enableNominations: c('cfgFeatNominations'),
        maintenanceMode: c('cfgFeatMaint'),
        maintenanceMessage: v('cfgMaintMsg')
      }
    };
  };

  AdminDashboard.prototype.bindSiteConfig = function () {
    var self = this;
    var form = $('adminSiteConfigForm');
    if (!form) return;

    var grid = $('adminPaletteGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-palette-pick]');
        if (!btn) return;
        var id = btn.dataset.palettePick;
        self.renderPaletteGrid(id);
        if (g.HshsPalettes && g.HshsPalettes.pick) g.HshsPalettes.pick(id);
      });
    }

    ['cfgAnnEnabled', 'cfgAnnTone', 'cfgAnnText', 'cfgAnnCtaLabel'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', function () { self.updateAnnPreview(); });
      if (el) el.addEventListener('change', function () { self.updateAnnPreview(); });
    });

    if ($('cfgPreviewBtn')) {
      $('cfgPreviewBtn').addEventListener('click', function () {
        var cfg = self.readSiteConfigForm();
        if (g.HshsSiteConfig) g.HshsSiteConfig.savePreview(cfg);
        self.fillSiteConfigForm(cfg, 'preview');
        setFeedback('cfgFeedback', 'Local preview saved in this browser. Publish site-wide to share with everyone.', false);
        toast('Preview applied locally', 'success');
      });
    }

    if ($('cfgDiscardBtn')) {
      $('cfgDiscardBtn').addEventListener('click', function () {
        if (g.HshsSiteConfig) g.HshsSiteConfig.clearPreview();
        setTimeout(function () { self.loadSiteConfig(); }, 150);
        setFeedback('cfgFeedback', 'Local preview cleared.', false);
      });
    }

    if ($('cfgResetBtn')) {
      $('cfgResetBtn').addEventListener('click', async function () {
        var ok = await confirmAction('Reset site customization fields back to default values?', 'Reset');
        if (!ok || !g.HshsSiteConfig) return;
        var def = g.HshsSiteConfig.DEFAULTS;
        self.fillSiteConfigForm(def, 'defaults');
        if (g.HshsPalettes) g.HshsPalettes.pick(def.theme.palette);
        setFeedback('cfgFeedback', 'Defaults loaded into the form. Click Preview or Publish to apply.', false);
      });
    }

    if ($('cfgExportBtn')) {
      $('cfgExportBtn').addEventListener('click', function () {
        var blob = new Blob([JSON.stringify(self.readSiteConfigForm(), null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'hshs-site-config.json';
        a.click();
        URL.revokeObjectURL(url);
        toast('Settings exported');
      });
    }

    if ($('cfgImportInput')) {
      $('cfgImportInput').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || '{}'));
            self.fillSiteConfigForm(parsed, 'preview');
            setFeedback('cfgFeedback', 'Imported JSON into form. Review and click Preview or Publish.', false);
          } catch (err) {
            setFeedback('cfgFeedback', 'Invalid JSON file.', true);
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var cfg = self.readSiteConfigForm();
      var btn = $('cfgPublishBtn');
      if (btn) btn.disabled = true;
      setFeedback('cfgFeedback', 'Publishing site settings…', false);
      try {
        var token = await self.getToken();
        var res = await fetch('/api/admin/site-config', {
          method: 'PUT',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ config: cfg })
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
        if (g.HshsSiteConfig) g.HshsSiteConfig.setPublishedCache(data.config || cfg);
        self.fillSiteConfigForm(data.config || cfg, 'database');
        setFeedback('cfgFeedback', 'Published globally for all visitors.', false);
        toast('Site settings published', 'success');
      } catch (err) {
        setFeedback('cfgFeedback', (err && err.message || 'Publish failed') + ' You can still click Preview locally.', true);
        toast('Could not publish globally', 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  };

  /* ---------------- HOME HERO SLIDES ---------------- */
  AdminDashboard.prototype.renderHeroSlides = function () {
    var host = $('heroSlidesList');
    if (!host) return;
    if (!this.heroSlides.length) {
      host.innerHTML = '<div class="admin-empty">No hero slides uploaded yet.</div>';
      return;
    }
    host.innerHTML = this.heroSlides.map(function (s, i) {
      var img = safeUrl(s.url);
      return '<article class="home-hero-slide" data-slide-idx="' + i + '">' +
        (img ? '<img src="' + esc(img) + '" alt="' + esc(s.alt || '') + '">' : '') +
        '<div class="home-hero-slide-controls">' +
          '<label class="home-hero-enabled"><input type="checkbox" data-slide-toggle="' + i + '"' + (s.enabled ? ' checked' : '') + '> Visible</label>' +
          '<input class="home-hero-alt" data-slide-alt="' + i + '" maxlength="120" value="' + esc(s.alt || '') + '" placeholder="Alt text description">' +
          '<div class="home-hero-actions">' +
            '<button type="button" data-slide-move="up" data-idx="' + i + '"' + (i === 0 ? ' disabled' : '') + '>&uarr;</button>' +
            '<button type="button" data-slide-move="down" data-idx="' + i + '"' + (i === this.heroSlides.length - 1 ? ' disabled' : '') + '>&darr;</button>' +
            '<button type="button" class="home-hero-remove" data-slide-remove="' + i + '"><i class="fa-solid fa-trash"></i></button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }, this).join('');
  };

  AdminDashboard.prototype.bindHeroSlides = function () {
    var self = this;
    var host = $('heroSlidesList');
    if (host) {
      host.addEventListener('change', function (e) {
        var t = e.target;
        if (t.dataset.slideToggle != null) {
          self.heroSlides[Number(t.dataset.slideToggle)].enabled = t.checked;
        }
        if (t.dataset.slideAlt != null) {
          self.heroSlides[Number(t.dataset.slideAlt)].alt = t.value;
        }
      });
      host.addEventListener('click', function (e) {
        var rm = e.target.closest('[data-slide-remove]');
        if (rm) {
          self.heroSlides.splice(Number(rm.dataset.slideRemove), 1);
          self.renderHeroSlides();
          return;
        }
        var mv = e.target.closest('[data-slide-move]');
        if (mv) {
          var i = Number(mv.dataset.idx);
          var dir = mv.dataset.slideMove === 'up' ? -1 : 1;
          var j = i + dir;
          if (j >= 0 && j < self.heroSlides.length) {
            var tmp = self.heroSlides[i];
            self.heroSlides[i] = self.heroSlides[j];
            self.heroSlides[j] = tmp;
            self.renderHeroSlides();
          }
        }
      });
    }
    var addBtn = $('heroSlideAddBtn');
    if (addBtn) {
      addBtn.addEventListener('click', async function () {
        var input = $('heroSlideFile');
        var file = input && input.files && input.files[0];
        if (!file) { setFeedback('heroSlidesFeedback', 'Choose an image first.', true); return; }
        if (self.heroSlides.length >= 8) { setFeedback('heroSlidesFeedback', 'Maximum 8 hero slides.', true); return; }
        if (!g.HshsStorage || !g.HshsStorage.uploadAdmin) { setFeedback('heroSlidesFeedback', 'R2 upload service unavailable.', true); return; }
        addBtn.disabled = true;
        setFeedback('heroSlidesFeedback', 'Uploading slide to R2…', false);
        try {
          var up = await g.HshsStorage.uploadAdmin(file);
          self.heroSlides.push({ key: up.key, url: up.url, alt: file.name.replace(/\.[^.]+$/, ''), enabled: true, order: self.heroSlides.length });
          input.value = '';
          self.renderHeroSlides();
          setFeedback('heroSlidesFeedback', 'Slide uploaded. Click Save slides to publish.', false);
        } catch (err) {
          setFeedback('heroSlidesFeedback', err && err.message || 'Slide upload failed.', true);
        } finally {
          addBtn.disabled = false;
        }
      });
    }
    var saveBtn = $('heroSlidesSaveBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', async function () {
        if (!g.adminApi || !g.adminApi.saveHomeHero) { setFeedback('heroSlidesFeedback', 'Admin Worker unavailable.', true); return; }
        saveBtn.disabled = true;
        try {
          await g.adminApi.saveHomeHero(self.heroSlides);
          setFeedback('heroSlidesFeedback', 'Hero slides saved.', false);
          toast('Hero slides updated', 'success');
        } catch (err) {
          setFeedback('heroSlidesFeedback', err && err.message || 'Could not save slides.', true);
        } finally {
          saveBtn.disabled = false;
        }
      });
    }
  };

  /* ---------------- CREATE CONTENT ---------------- */
  AdminDashboard.prototype.bindCreateForm = function () {
    var self = this;
    var form = $('adminUploadForm');
    if (!form) return;
    var preview = $('adminUploadPreview');
    var fileInput = $('upFile');
    var previewUrl = '';
    if (fileInput && preview) {
      fileInput.addEventListener('change', function () {
        if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; }
        preview.replaceChildren();
        var f = fileInput.files && fileInput.files[0];
        if (!f) return;
        previewUrl = URL.createObjectURL(f);
        var el = document.createElement(f.type.indexOf('video/') === 0 ? 'video' : 'img');
        el.src = previewUrl;
        if (el.tagName === 'VIDEO') el.controls = true;
        preview.appendChild(el);
        var meta = document.createElement('p');
        meta.className = 'admin-file-meta';
        meta.textContent = f.name + ' · ' + (f.size / 1048576).toFixed(2) + ' MB';
        preview.appendChild(meta);
      });
    }
    if ($('upResetBtn')) {
      $('upResetBtn').addEventListener('click', function () {
        form.reset();
        if (preview) preview.replaceChildren();
        setFeedback('upFeedback', '', false);
      });
    }
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!g.adminApi || !g.adminApi.createContent) {
        setFeedback('upFeedback', 'Admin Worker is required to publish content.', true);
        return;
      }
      var title = String($('upTitle').value || '').trim();
      if (!title) { setFeedback('upFeedback', 'Please enter a title.', true); return; }
      var target = $('upTarget').value;
      var file = fileInput && fileInput.files && fileInput.files[0];
      var posterFile = $('upPoster') && $('upPoster').files && $('upPoster').files[0];
      var submit = $('upSubmitBtn');
      var progWrap = $('upProgressWrap');
      var progBar = $('upProgressBar');
      submit.disabled = true;
      try {
        var uploaded = null;
        var poster = null;
        if (file) {
          if (progWrap) progWrap.hidden = false;
          setFeedback('upFeedback', 'Uploading media to R2…', false);
          uploaded = await g.HshsStorage.uploadAdmin(file, {
            onProgress: function (p) { if (progBar) progBar.style.width = (p.percent || 10) + '%'; }
          });
        }
        if (posterFile) {
          setFeedback('upFeedback', 'Uploading poster image…', false);
          poster = await g.HshsStorage.uploadAdmin(posterFile);
        }
        var payload = {
          target: target,
          title: title,
          description: String($('upDesc').value || '').trim(),
          category: $('upCategory').value,
          class_tag: $('upClass').value,
          status: $('upStatus').value,
          feature: !!$('upFeatured').checked,
          event_id: $('upEventId').value || undefined
        };
        if (uploaded) {
          if (uploaded.kind === 'video') {
            payload.type = 'video';
            payload.video_url = uploaded.url;
            payload.media_key = uploaded.key;
          } else {
            payload.type = 'photo';
            payload.image_url = uploaded.url;
            payload.thumbnail_url = uploaded.url;
            payload.media_key = uploaded.key;
          }
        }
        if (poster) {
          payload.thumbnail_url = poster.url;
          payload.poster_key = poster.key;
        }
        setFeedback('upFeedback', 'Saving record…', false);
        await g.adminApi.createContent(payload);
        form.reset();
        if (preview) preview.replaceChildren();
        setFeedback('upFeedback', 'Published successfully!', false);
        toast('Content published', 'success');
        await self.loadContent();
        await self.loadOfficial();
        self.updateStats();
      } catch (err) {
        setFeedback('upFeedback', err && err.message || 'Publish failed.', true);
      } finally {
        submit.disabled = false;
        if (progWrap) progWrap.hidden = true;
        if (progBar) progBar.style.width = '0%';
      }
    });
  };

  /* ---------------- FEATURED & RECENT ITEMS ---------------- */
  AdminDashboard.prototype.renderRecentItems = function () {
    var q = String($('featSearch') && $('featSearch').value || '').trim().toLowerCase();
    var filter = String($('featFilter') && $('featFilter').value || 'all');
    var filtered = this.items.filter(function (item) {
      if (filter === 'featured' && !item.featured) return false;
      if (filter !== 'all' && filter !== 'featured' && item._col !== filter) return false;
      if (!q) return true;
      return [item.title, item.description, item.category, item._col].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var renderRow = function (item) {
      var icon = item._col === 'videos' ? 'fa-video' : item._col === 'photos' ? 'fa-image' : 'fa-newspaper';
      var title = item.title || item.description || 'Untitled';
      return '<div class="admin-item-row">' +
        '<span class="admin-type-icon"><i class="fa-solid ' + icon + '"></i></span>' +
        '<div class="admin-item-copy"><strong>' + esc(title) + '</strong><small>' + esc(item._col) + (item.category ? ' · ' + esc(item.category) : '') + (item.featured ? ' · Featured' : '') + '</small></div>' +
        '<button type="button" class="admin-btn ' + (item.featured ? 'admin-btn-quiet' : 'admin-btn-primary') + ' admin-pin-one" data-pin-toggle="' + esc(item.id) + '" data-pin-col="' + esc(item._col) + '" data-pin-next="' + String(!item.featured) + '">' + (item.featured ? 'Unpin' : 'Pin') + '</button>' +
      '</div>';
    };
    var main = $('recentItems');
    if (main) main.innerHTML = filtered.length ? filtered.slice(0, 30).map(renderRow).join('') : '<div class="admin-empty">No matching items found.</div>';
    var overview = $('overviewRecentItems');
    if (overview) overview.innerHTML = this.items.length ? this.items.slice(0, 5).map(renderRow).join('') : '<div class="admin-empty">No content published yet.</div>';
  };

  AdminDashboard.prototype.toggleFeature = async function (id, col, featured) {
    if (!g.adminApi || !g.adminApi.feature) {
      setFeedback('featFeedback', 'Admin Worker is required to pin items.', true);
      return;
    }
    try {
      await g.adminApi.feature(id, featured, col);
      this.items.forEach(function (item) {
        if (String(item.id) === String(id) && item._col === col) item.featured = featured;
      });
      this.renderRecentItems();
      setFeedback('featFeedback', featured ? 'Pinned to Featured Today.' : 'Unpinned from Featured Today.', false);
      toast(featured ? 'Pinned to homepage' : 'Unpinned', 'success');
    } catch (err) {
      setFeedback('featFeedback', err && err.message || 'Could not update featured state.', true);
    }
  };

  AdminDashboard.prototype.bindFeaturedControls = function () {
    var self = this;
    if ($('featSearch')) $('featSearch').addEventListener('input', function () { self.renderRecentItems(); });
    if ($('featFilter')) $('featFilter').addEventListener('change', function () { self.renderRecentItems(); });
    var panels = $('adminPanels');
    if (panels) {
      panels.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-pin-toggle]');
        if (!btn) return;
        self.toggleFeature(btn.dataset.pinToggle, btn.dataset.pinCol, btn.dataset.pinNext === 'true');
      });
    }
    if ($('pinBtn')) $('pinBtn').addEventListener('click', function () {
      var id = String($('pinId').value || '').trim();
      if (!id) return;
      self.toggleFeature(id, $('pinCol').value, true);
    });
    if ($('unpinBtn')) $('unpinBtn').addEventListener('click', function () {
      var id = String($('pinId').value || '').trim();
      if (!id) return;
      self.toggleFeature(id, $('pinCol').value, false);
    });
  };

  /* ---------------- MEDIA SLOTS ---------------- */
  AdminDashboard.prototype.renderSlots = function () {
    var host = $('adminSlotsList');
    if (!host) return;
    if (!this.slots.length) {
      host.innerHTML = '<div class="admin-empty">No media slots found yet.</div>';
      return;
    }
    host.innerHTML = this.slots.map(function (slot) {
      return '<form class="admin-slot-card" data-slot-key="' + esc(slot.key) + '">' +
        '<div class="admin-slot-head"><strong>' + esc(slot.label || slot.key) + '</strong><small>' + esc(slot.key) + ' · ' + esc(slot.page || '') + '</small></div>' +
        '<div class="admin-form-row three">' +
          '<label>Layout<select name="layout">' + ['carousel', 'grid', 'strip', 'card'].map(function (l) { return '<option value="' + l + '"' + (slot.layout === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></label>' +
          '<label>Mode<select name="mode">' + ['manual', 'latest', 'most_liked', 'mixed'].map(function (m) { return '<option value="' + m + '"' + (slot.mode === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
          '<label>Max<input type="number" name="max_items" min="1" max="100" value="' + esc(slot.max_items || 6) + '"></label>' +
        '</div>' +
        '<div class="admin-form-row">' +
          '<label>Aspect ratio<input name="aspect_ratio" value="' + esc(slot.aspect_ratio || '16/9') + '" placeholder="16/9"></label>' +
          '<label class="admin-switch-inline"><input type="checkbox" name="visible"' + (slot.visible !== false ? ' checked' : '') + '> Visible</label>' +
        '</div>' +
        '<button type="submit" class="admin-btn admin-btn-quiet">Save slot</button>' +
      '</form>';
    }).join('');
  };

  AdminDashboard.prototype.bindSlotsControls = function () {
    var self = this;
    var host = $('adminSlotsList');
    if (!host) return;
    host.addEventListener('submit', async function (e) {
      var form = e.target.closest('[data-slot-key]');
      if (!form) return;
      e.preventDefault();
      var key = form.dataset.slotKey;
      var slot = self.slots.find(function (s) { return s.key === key; });
      if (!slot) return;
      try {
        var token = await self.getToken();
        var res = await fetch('/api/admin/media', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save-slot',
            key: key,
            label: slot.label || key,
            page: slot.page || 'home',
            layout: form.elements.layout.value,
            mode: form.elements.mode.value,
            max_items: Number(form.elements.max_items.value),
            aspect_ratio: form.elements.aspect_ratio.value,
            visible: form.elements.visible.checked
          })
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) throw new Error(data.error || 'Could not save slot');
        setFeedback('slotsFeedback', 'Saved slot ' + key + '.', false);
        toast('Slot saved', 'success');
      } catch (err) {
        setFeedback('slotsFeedback', err && err.message || 'Slot update failed.', true);
      }
    });
  };

  /* ---------------- EVENTS ---------------- */
  function parseLocalDate(raw) {
    if (!raw) return null;
    var s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      var p = s.split('-');
      var local = new Date(+p[0], +p[1] - 1, +p[2]);
      return isNaN(local) ? null : local;
    }
    var d = new Date(s);
    return isNaN(d) ? null : d;
  }

  function eventCountdown(d) {
    if (!d) return { label: '', kind: 'none', isPast: false };
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var diff = Math.round((target - today) / 86400000);
    if (diff < 0) return { label: 'Past', kind: 'past', isPast: true };
    if (diff === 0) return { label: 'Today', kind: 'today', isPast: false };
    if (diff === 1) return { label: 'Tomorrow', kind: 'soon', isPast: false };
    if (diff <= 7) return { label: 'In ' + diff + ' days', kind: 'soon', isPast: false };
    return { label: 'In ' + diff + ' days', kind: 'upcoming', isPast: false };
  }

  function formatEventMetaDate(raw) {
    var d = parseLocalDate(raw);
    if (!d) return 'Date to be announced';
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }

  function parseEventDetails(rawDesc) {
    var lines = String(rawDesc || '').replace(/\r\n/g, '\n').split('\n');
    var meta = { timeStart: '', timeEnd: '', category: 'Campus', audience: '' };
    var body = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var tm = line.match(/^\s*Time:\s*(\d{2}:\d{2})(?:\s*[–-]\s*(\d{2}:\d{2}))?\s*$/i);
      if (tm) { meta.timeStart = tm[1] || ''; meta.timeEnd = tm[2] || ''; continue; }
      var cm = line.match(/^\s*Category:\s*(.+?)\s*$/i);
      if (cm) { meta.category = cm[1].slice(0, 40); continue; }
      var am = line.match(/^\s*Audience:\s*(.+?)\s*$/i);
      if (am) { meta.audience = am[1].slice(0, 140); continue; }
      body.push(line);
    }
    return {
      body: body.join('\n').trim(),
      timeStart: meta.timeStart,
      timeEnd: meta.timeEnd,
      category: meta.category,
      audience: meta.audience
    };
  }

  function composeEventDescription(body, meta) {
    var parts = [];
    var cleanBody = String(body || '').trim();
    if (cleanBody) parts.push(cleanBody);
    var extra = [];
    if (meta.timeStart) extra.push('Time: ' + meta.timeStart + (meta.timeEnd ? ' – ' + meta.timeEnd : ''));
    if (meta.category && meta.category !== 'Campus') extra.push('Category: ' + meta.category);
    if (meta.audience) extra.push('Audience: ' + meta.audience);
    if (extra.length) parts.push(extra.join('\n'));
    return parts.join('\n\n').slice(0, 2000);
  }

  AdminDashboard.prototype.updateEventPreview = function () {
    var titleEl = $('evTitle'), dateEl = $('evDate'), placeEl = $('evPlace');
    var catEl = $('evCategory'), startEl = $('evTimeStart'), endEl = $('evTimeEnd');
    var audEl = $('evAudience'), descEl = $('evDesc'), coverEl = $('evCover');

    var title = String(titleEl && titleEl.value || '').trim() || 'Event title';
    var dateVal = dateEl && dateEl.value || '';
    var d = parseLocalDate(dateVal);
    var cd = eventCountdown(d);
    var place = String(placeEl && placeEl.value || '').trim();
    var cat = String(catEl && catEl.value || 'Campus').trim();
    var tStart = startEl && startEl.value || '';
    var tEnd = endEl && endEl.value || '';
    var aud = String(audEl && audEl.value || '').trim();
    var desc = String(descEl && descEl.value || '').trim();
    var coverUrl = safeUrl(coverEl && coverEl.value || '');

    var composed = composeEventDescription(desc, { timeStart: tStart, timeEnd: tEnd, category: cat, audience: aud });
    var countEl = $('evDescCount');
    if (countEl) {
      countEl.textContent = composed.length + ' / 2000';
      countEl.classList.toggle('is-near-limit', composed.length > 1800);
    }

    var pMedia = $('evPreviewMedia');
    if (pMedia) {
      var existingImg = pMedia.querySelector('img');
      if (coverUrl) {
        if (!existingImg) {
          existingImg = document.createElement('img');
          existingImg.alt = 'Event cover preview';
          pMedia.insertBefore(existingImg, pMedia.firstChild);
        }
        if (existingImg.getAttribute('src') !== coverUrl) existingImg.setAttribute('src', coverUrl);
      } else if (existingImg) {
        existingImg.remove();
      }
    }

    var pDate = $('evPreviewDate');
    if (pDate) {
      pDate.innerHTML = d
        ? '<b>' + esc(d.toLocaleString('en-US', { month: 'short' }).toUpperCase()) + '</b><strong>' + d.getDate() + '</strong>'
        : '<b>TBD</b><strong>&bull;</strong>';
    }
    if ($('evPreviewCat')) $('evPreviewCat').textContent = cat || 'Campus';
    var pCd = $('evPreviewCountdown');
    if (pCd) {
      pCd.hidden = !cd.label;
      pCd.textContent = cd.label;
      pCd.className = 'admin-ev-preview-countdown is-' + cd.kind;
    }
    if ($('evPreviewTitle')) $('evPreviewTitle').textContent = title;
    var metaBits = [formatEventMetaDate(dateVal)];
    if (tStart) metaBits.push(tStart + (tEnd ? ' – ' + tEnd : ''));
    if (place) metaBits.push(place);
    if ($('evPreviewMeta')) $('evPreviewMeta').textContent = metaBits.join(' · ');
    if ($('evPreviewDesc')) {
      $('evPreviewDesc').textContent = desc || aud || 'Add a short description so students know what to expect.';
    }

    var coverPreview = $('evCoverPreview');
    var clearBtn = $('evCoverClear');
    if (coverPreview) coverPreview.innerHTML = coverUrl ? '<img src="' + esc(coverUrl) + '" alt="Selected cover">' : '';
    if (clearBtn) clearBtn.hidden = !coverUrl;
  };

  AdminDashboard.prototype.renderEvents = function () {
    var sel = $('upEventId');
    if (sel) {
      sel.innerHTML = '<option value="">No event linked</option>' + this.events.map(function (ev) {
        return '<option value="' + esc(ev.id) + '">' + esc(ev.title) + (ev.date ? ' · ' + esc(ev.date) : '') + '</option>';
      }).join('');
    }
    var filter = this.evFilter || 'all';
    var q = String($('evSearch') && $('evSearch').value || '').trim().toLowerCase();
    var editingId = $('evEditId') ? String($('evEditId').value || '') : '';

    var filtered = this.events.filter(function (ev) {
      var d = parseLocalDate(ev.date);
      var cd = eventCountdown(d);
      if (filter === 'upcoming' && cd.isPast) return false;
      if (filter === 'past' && !cd.isPast) return false;
      if (!q) return true;
      return [ev.title, ev.location, ev.description, ev.date].join(' ').toLowerCase().indexOf(q) !== -1;
    });

    if ($('evListCount')) $('evListCount').textContent = String(filtered.length) + (filtered.length !== this.events.length ? ' / ' + this.events.length : '');

    var renderCard = function (ev, full) {
      var d = parseLocalDate(ev.date);
      var cd = eventCountdown(d);
      var parsed = parseEventDetails(ev.description);
      var cover = safeUrl(ev.cover_url);
      var isEditing = full && editingId && String(ev.id) === editingId;
      var dateChip = d
        ? '<span class="admin-ev-chip-date"><b>' + esc(d.toLocaleString('en-US', { month: 'short' }).toUpperCase()) + '</b><strong>' + d.getDate() + '</strong></span>'
        : '<span class="admin-ev-chip-date"><b>TBD</b><strong>&bull;</strong></span>';
      if (!full) {
        return '<div class="admin-event-row">' +
          dateChip +
          '<div class="admin-event-copy"><strong>' + esc(ev.title) + '</strong><small>' + esc(formatEventMetaDate(ev.date)) + (ev.location ? ' · ' + esc(ev.location) : '') + '</small></div>' +
          (cd.label ? '<span class="admin-ev-status is-' + esc(cd.kind) + '">' + esc(cd.label) + '</span>' : '') +
        '</div>';
      }
      var metaLine = [formatEventMetaDate(ev.date)];
      if (parsed.timeStart) metaLine.push(parsed.timeStart + (parsed.timeEnd ? '–' + parsed.timeEnd : ''));
      if (ev.location) metaLine.push(ev.location);
      return '<article class="admin-ev-item-card' + (isEditing ? ' is-editing' : '') + '">' +
        '<div class="admin-ev-item-thumb">' +
          (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy">' : '') +
          dateChip +
        '</div>' +
        '<div class="admin-ev-item-body">' +
          '<div class="admin-ev-item-top">' +
            '<span class="admin-ev-cat-tag">' + esc(parsed.category || 'Campus') + '</span>' +
            (cd.label ? '<span class="admin-ev-status is-' + esc(cd.kind) + '">' + esc(cd.label) + '</span>' : '') +
          '</div>' +
          '<strong>' + esc(ev.title) + '</strong>' +
          '<small>' + esc(metaLine.join(' · ')) + '</small>' +
          (parsed.body ? '<p>' + esc(parsed.body) + '</p>' : '') +
          '<div class="admin-ev-item-actions">' +
            '<button type="button" class="admin-btn admin-btn-primary admin-ev-btn-sm" data-ev-edit="' + esc(ev.id) + '"><i class="fa-solid fa-pen"></i> Edit</button>' +
            '<button type="button" class="admin-btn admin-btn-quiet admin-ev-btn-sm" data-ev-dup="' + esc(ev.id) + '"><i class="fa-regular fa-copy"></i> Copy</button>' +
            '<a class="admin-btn admin-btn-quiet admin-ev-btn-sm" href="/events/?id=' + encodeURIComponent(ev.id) + '" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>' +
            '<button type="button" class="admin-icon-btn" data-ev-del="' + esc(ev.id) + '" aria-label="Delete event"><i class="fa-solid fa-trash"></i></button>' +
          '</div>' +
        '</div>' +
      '</article>';
    };

    if ($('eventsList')) {
      $('eventsList').innerHTML = filtered.length
        ? filtered.map(function (ev) { return renderCard(ev, true); }).join('')
        : '<div class="admin-empty">' + (this.events.length ? 'No events match this filter.' : 'No events scheduled yet. Use the editor to create your first event.') + '</div>';
    }
    if ($('overviewEventsList')) {
      var upcoming = this.events.filter(function (ev) { return !eventCountdown(parseLocalDate(ev.date)).isPast; });
      var previewList = upcoming.length ? upcoming.slice(0, 4) : this.events.slice(0, 4);
      $('overviewEventsList').innerHTML = previewList.length
        ? previewList.map(function (ev) { return renderCard(ev, false); }).join('')
        : '<div class="admin-empty">No upcoming events.</div>';
    }
  };

  AdminDashboard.prototype.bindEventForm = function () {
    var self = this;
    var form = $('adminEventForm');
    if (!form) return;
    this.evFilter = 'all';

    ['evTitle', 'evDate', 'evTimeStart', 'evTimeEnd', 'evPlace', 'evCategory', 'evAudience', 'evCover', 'evDesc'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () { self.updateEventPreview(); });
      el.addEventListener('change', function () { self.updateEventPreview(); });
    });

    if ($('evCoverClear')) {
      $('evCoverClear').addEventListener('click', function () {
        if ($('evCover')) $('evCover').value = '';
        if ($('evCoverFile')) $('evCoverFile').value = '';
        self.updateEventPreview();
      });
    }

    if ($('evCoverFile')) {
      $('evCoverFile').addEventListener('change', async function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
          setFeedback('adminFeedback', 'Choose a JPG, PNG, or WebP cover image.', true);
          return;
        }
        if (!g.HshsStorage || !g.HshsStorage.uploadAdmin) {
          setFeedback('adminFeedback', 'Cover upload requires the Admin Worker. You can still paste an image URL.', true);
          e.target.value = '';
          return;
        }
        var note = $('evCoverNote');
        if (note) note.textContent = 'Uploading cover image to Cloudflare R2…';
        try {
          var uploaded = await g.HshsStorage.uploadAdmin(file);
          if ($('evCover')) $('evCover').value = uploaded.url || '';
          self.updateEventPreview();
          if (note) note.textContent = 'Cover uploaded! Save the event to apply.';
          toast('Cover image uploaded', 'success');
        } catch (err) {
          if (note) note.textContent = 'Upload failed — try pasting an image URL instead.';
          setFeedback('adminFeedback', err && err.message || 'Cover upload failed.', true);
        } finally {
          e.target.value = '';
        }
      });
    }

    var resetEdit = function () {
      form.reset();
      $('evEditId').value = '';
      if ($('evCategory')) $('evCategory').value = 'Campus';
      if ($('evFormTitle')) $('evFormTitle').textContent = 'Add upcoming event';
      if ($('addEventBtn')) $('addEventBtn').innerHTML = '<i class="fa-solid fa-calendar-plus"></i> Add event';
      if ($('cancelEventEdit')) $('cancelEventEdit').hidden = true;
      if ($('evModeBadge')) $('evModeBadge').hidden = true;
      self.updateEventPreview();
      self.renderEvents();
    };
    if ($('cancelEventEdit')) $('cancelEventEdit').addEventListener('click', resetEdit);

    var populateForm = function (ev, asEdit) {
      var parsed = parseEventDetails(ev.description);
      $('evEditId').value = asEdit ? ev.id : '';
      $('evTitle').value = asEdit ? (ev.title || '') : ((ev.title || 'Event') + ' (Copy)');
      $('evDate').value = ev.date || '';
      $('evTimeStart').value = parsed.timeStart || '';
      $('evTimeEnd').value = parsed.timeEnd || '';
      $('evPlace').value = ev.location || '';
      if ($('evCategory')) {
        var matched = Array.prototype.some.call($('evCategory').options, function (o) { return o.value === parsed.category; });
        $('evCategory').value = matched ? parsed.category : 'Campus';
      }
      $('evAudience').value = parsed.audience || '';
      $('evCover').value = ev.cover_url || '';
      $('evDesc').value = parsed.body || '';
      if ($('evFormTitle')) $('evFormTitle').textContent = asEdit ? 'Edit event' : 'Duplicate event';
      if ($('addEventBtn')) $('addEventBtn').innerHTML = asEdit ? '<i class="fa-solid fa-floppy-disk"></i> Save changes' : '<i class="fa-solid fa-calendar-plus"></i> Add event';
      if ($('cancelEventEdit')) $('cancelEventEdit').hidden = !asEdit;
      if ($('evModeBadge')) {
        $('evModeBadge').hidden = !asEdit;
        $('evModeBadge').textContent = 'Editing';
        $('evModeBadge').className = 'admin-pill-state is-preview';
      }
      self.updateEventPreview();
      self.renderEvents();
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!g.adminApi) { setFeedback('adminFeedback', 'Admin Worker unavailable.', true); return; }
      var id = $('evEditId').value;
      var payload = {
        title: String($('evTitle').value || '').trim(),
        date: $('evDate').value,
        location: String($('evPlace').value || '').trim(),
        cover_url: safeUrl($('evCover').value),
        description: composeEventDescription($('evDesc').value, {
          timeStart: $('evTimeStart') ? $('evTimeStart').value : '',
          timeEnd: $('evTimeEnd') ? $('evTimeEnd').value : '',
          category: $('evCategory') ? $('evCategory').value : 'Campus',
          audience: $('evAudience') ? String($('evAudience').value || '').trim() : ''
        })
      };
      var submit = $('addEventBtn');
      if (submit) submit.disabled = true;
      try {
        if (id) await g.adminApi.updateEvent(id, payload);
        else await g.adminApi.createEvent(payload);
        resetEdit();
        setFeedback('adminFeedback', id ? 'Event updated successfully.' : 'Event added to the school calendar.', false);
        toast(id ? 'Event updated' : 'Event added', 'success');
        await self.loadEvents();
        self.updateStats();
      } catch (err) {
        setFeedback('adminFeedback', err && err.message || 'Could not save event.', true);
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    if ($('evSearch')) $('evSearch').addEventListener('input', function () { self.renderEvents(); });
    document.querySelectorAll('[data-ev-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.evFilter = btn.dataset.evFilter;
        document.querySelectorAll('[data-ev-filter]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        self.renderEvents();
      });
    });

    if ($('eventsList')) {
      $('eventsList').addEventListener('click', async function (e) {
        var ed = e.target.closest('[data-ev-edit]');
        if (ed) {
          var ev = self.events.find(function (x) { return String(x.id) === ed.dataset.evEdit; });
          if (ev) populateForm(ev, true);
          return;
        }
        var dup = e.target.closest('[data-ev-dup]');
        if (dup) {
          var src = self.events.find(function (x) { return String(x.id) === dup.dataset.evDup; });
          if (src) populateForm(src, false);
          return;
        }
        var dl = e.target.closest('[data-ev-del]');
        if (dl) {
          var ok = await confirmAction('Delete this event from the school calendar?', 'Delete');
          if (!ok) return;
          try {
            await g.adminApi.deleteEvent(dl.dataset.evDel);
            if ($('evEditId') && $('evEditId').value === dl.dataset.evDel) resetEdit();
            toast('Event deleted', 'success');
            await self.loadEvents();
            self.updateStats();
          } catch (err) {
            setFeedback('adminFeedback', err && err.message || 'Could not delete event.', true);
          }
        }
      });
    }

    this.updateEventPreview();
  };

  /* ---------------- OFFICIAL POSTS ---------------- */
  AdminDashboard.prototype.renderOfficial = function () {
    var host = $('officialList');
    if (!host) return;
    if (!this.official.length) {
      host.innerHTML = '<div class="admin-empty">No official posts yet.</div>';
      return;
    }
    host.innerHTML = this.official.map(function (p) {
      return '<div class="admin-item-row">' +
        '<span class="admin-type-icon"><i class="fa-solid fa-bullhorn"></i></span>' +
        '<div class="admin-item-copy"><strong>' + esc(p.title || 'Untitled post') + '</strong><small>' + esc(p.status || 'published') + (p.category ? ' · ' + esc(p.category) : '') + (p.featured ? ' · Featured' : '') + '</small></div>' +
        '<div class="admin-event-actions">' +
          '<button type="button" class="admin-btn admin-btn-quiet" data-off-feat="' + esc(p.id) + '" data-off-next="' + String(!p.featured) + '">' + (p.featured ? 'Unpin' : 'Pin') + '</button>' +
          '<button type="button" class="admin-icon-btn" data-off-del="' + esc(p.id) + '" aria-label="Delete official post"><i class="fa-solid fa-trash"></i></button>' +
        '</div>' +
      '</div>';
    }).join('');
  };

  AdminDashboard.prototype.bindOfficialControls = function () {
    var self = this;
    var host = $('officialList');
    if (!host) return;
    host.addEventListener('click', async function (e) {
      var feat = e.target.closest('[data-off-feat]');
      if (feat) {
        await self.toggleFeature(feat.dataset.offFeat, 'posts', feat.dataset.offNext === 'true');
        await self.loadOfficial();
        return;
      }
      var dl = e.target.closest('[data-off-del]');
      if (dl) {
        var ok = await confirmAction('Delete this official post permanently?', 'Delete');
        if (!ok) return;
        try {
          await g.adminApi.deletePost(dl.dataset.offDel);
          toast('Official post deleted', 'success');
          await self.loadOfficial();
          await self.loadContent();
          self.updateStats();
        } catch (err) {
          setFeedback('officialFeedback', err && err.message || 'Delete failed.', true);
        }
      }
    });
  };

  /* ---------------- MODERATION / REPORTS ---------------- */
  AdminDashboard.prototype.renderReports = function () {
    var host = $('reportsList');
    if (!host) return;
    if (!this.reports.length) {
      host.innerHTML = '<div class="admin-empty">Queue is clear. No open reports right now.</div>';
      return;
    }
    host.innerHTML = this.reports.map(function (r) {
      var thumb = safeUrl(r.thumbnail);
      return '<article class="admin-report-row">' +
        (thumb ? '<img class="admin-report-thumb" src="' + esc(thumb) + '" alt="">' : '<div class="admin-report-thumb admin-report-placeholder"><i class="fa-solid fa-flag"></i></div>') +
        '<div class="admin-report-copy">' +
          '<strong>' + esc(r.title || 'Reported item') + '</strong>' +
          '<small>' + esc(r.reason || 'other') + ' · ' + esc(r.item_table || '') + '</small>' +
          (r.details ? '<p>' + esc(r.details) + '</p>' : '') +
        '</div>' +
        '<div class="admin-report-actions">' +
          '<button type="button" class="admin-btn admin-btn-quiet" data-rep-status="dismissed" data-rep-id="' + esc(r.id) + '">Dismiss</button>' +
          '<button type="button" class="admin-btn admin-btn-primary" data-rep-status="actioned" data-rep-id="' + esc(r.id) + '">Mark actioned</button>' +
          (r.item_id && r.item_table ? '<button type="button" class="admin-btn admin-btn-danger" data-rep-del-id="' + esc(r.item_id) + '" data-rep-del-col="' + esc(r.item_table) + '" data-rep-id="' + esc(r.id) + '">Delete item</button>' : '') +
        '</div>' +
      '</article>';
    }).join('');
  };

  AdminDashboard.prototype.bindReportsControls = function () {
    var self = this;
    if ($('reportsRefreshBtn')) $('reportsRefreshBtn').addEventListener('click', function () { self.loadReports().then(function () { self.updateStats(); }); });
    var host = $('reportsList');
    if (!host) return;
    host.addEventListener('click', async function (e) {
      var st = e.target.closest('[data-rep-status]');
      if (st) {
        try {
          await g.adminApi.updateReport(st.dataset.repId, st.dataset.repStatus);
          toast('Report updated', 'success');
          await self.loadReports();
          self.updateStats();
        } catch (err) {
          setFeedback('reportsFeedback', err && err.message || 'Could not update report.', true);
        }
        return;
      }
      var dl = e.target.closest('[data-rep-del-id]');
      if (dl) {
        var ok = await confirmAction('Delete this reported item and close the report?', 'Delete item');
        if (!ok) return;
        try {
          await g.adminApi.deleteContent(dl.dataset.repDelCol, dl.dataset.repDelId);
          await g.adminApi.updateReport(dl.dataset.repId, 'actioned');
          toast('Reported content removed', 'success');
          await self.loadReports();
          await self.loadContent();
          self.updateStats();
        } catch (err) {
          setFeedback('reportsFeedback', err && err.message || 'Could not remove content.', true);
        }
      }
    });
  };

  g.AdminDashboard = AdminDashboard;
  var dash = new AdminDashboard();
  g.adminDashboard = dash;

  function boot() {
    if (!$('adminDesk')) {
      setTimeout(boot, 60);
      return;
    }
    if (g.hshsAuthState === 'loading') {
      document.addEventListener('hshs:auth', function once() {
        if (g.hshsAuthState !== 'loading') {
          document.removeEventListener('hshs:auth', once);
          dash.init();
        }
      });
      setTimeout(function () { if (!dash._booted) { dash._booted = true; dash.init(); } }, 4000);
      return;
    }
    if (!dash._booted) {
      dash._booted = true;
      dash.init();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(typeof window !== 'undefined' ? window : this);
