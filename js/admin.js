// HSHS World — Admin control room

(function () {
  'use strict';
  const ALLOWED = new Set(['posts', 'photos', 'videos']);
  const CATEGORIES = [
    { id: 'events', label: 'Events' }, { id: 'sports', label: 'Sports' },
    { id: 'academics', label: 'Academics' }, { id: 'arts', label: 'Arts' },
    { id: 'clubs', label: 'Clubs' }, { id: 'campus', label: 'Campus' }
  ];
  const CLASSES = ['Campus', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&','<':'<','>':'>','"':'"',"'":'&#39;'})[c]);
  const safeMediaUrl = (v) => { const s = String(v || '').trim(); if (/^https:\/\/pub-cf880c90c5ff4ca697baac59284a6024\.r2\.dev\/[\w./-]+$/i.test(s) && !s.includes('..')) return s; if (/^\/assets\/[\w./-]+$/i.test(s) && !s.includes('..')) return s; return ''; };

  class AdminDashboard {
    constructor() {
      this.busy = false; this.items = []; this.official = []; this.heroSlides = []; this.heroBusy = false; this.editingEventId = null; this.isAdmin = false; this.authListenerBound = false; this.authorizedUid = ''; this.initSequence = 0; this.uploadTarget = 'posts';
      this.watchAuth();
      this.init();
    }

    watchAuth() {
      if (this.authListenerBound) return;
      this.authListenerBound = true;
      document.addEventListener('hshs:auth', () => {
        const user = window.hshsAuthUser;
        if (!user) {
          this.initSequence++;
          this.isAdmin = false;
          this.authorizedUid = '';
          this.showLock('Sign in required', 'Please sign in to access the control room.', '/login/');
          return;
        }
        if (this.isAdmin && this.authorizedUid === user.uid) return;
        this.showLock('Checking admin access', 'Verifying your account permissions…', null);
        this.init();
      });
    }

    async init() {
      const run = ++this.initSequence;
      const ready = await this.waitForAuth();
      if (run !== this.initSequence) return;
      const user = window.hshsAuthUser;
      if (!ready || !user || user.isAnonymous) {
        this.isAdmin = false;
        this.authorizedUid = '';
        this.showLock('Sign in required', 'Please sign in to access the control room.', '/login/');
        return;
      }
      if (this.isAdmin && this.authorizedUid === user.uid) {
        const panels = $('adminPanels');
        if (panels) panels.style.display = '';
        const lock = $('adminLock');
        if (lock) lock.style.display = 'none';
        return;
      }
      this.showLock('Checking admin access', 'Verifying your account permissions…', null);
      const apiReady = await this.waitForAdminApi();
      if (run !== this.initSequence) return;
      if (!apiReady || !window.adminApi || typeof window.adminApi.me !== 'function') {
        var loadErr = window.__hshsAdminApiLoadError || '';
        this.showLock('Admin service unavailable', loadErr || 'The admin API module did not load. Check the network tab for js/admin-api.js, then refresh.', null);
        return;
      }
      let me;
      try {
        me = await window.adminApi.me();
      } catch (e) {
        if (run !== this.initSequence) return;
        this.isAdmin = false;
        this.authorizedUid = '';
        var status = e && e.status;
        var msg = (e && e.message) || 'The server could not verify this account.';
        if (status === 401) {
          this.showLock('Sign-in rejected (401)', 'The Worker rejected this Firebase token. Sign out, sign in again, and ensure the account email is verified.', '/login/');
        } else if (status === 403) {
          this.showLock('Not an admin (403)', 'This account is signed in, but it is not on the Worker ADMIN_EMAILS list or the email is not verified. Ask an operator to add the verified email.', null);
        } else if (status === 0 || /Failed to fetch|NetworkError|Load failed/i.test(String(msg))) {
          this.showLock('Worker unreachable', 'Could not reach the admin Worker (hshs-r2-sign). Check that the Worker is deployed and ALLOWED_ORIGINS includes this site.', null);
        } else {
          this.showLock('Admin access check failed', (status ? ('HTTP ' + status + ': ') : '') + msg, null);
        }
        return;
      }
      if (run !== this.initSequence) return;
      if (!me || me.admin !== true) {
        this.isAdmin = false;
        this.authorizedUid = '';
        this.showLock('You do not have permission', 'The Worker returned a non-admin response for this account. Confirm ADMIN_EMAILS includes the verified email.', null);
        return;
      }
      this.isAdmin = true;
      this.authorizedUid = user.uid;
      this.render();
      this.bind();
      await Promise.all([this.loadRecentItems(), this.loadEventsList(), this.loadOfficialPosts(), this.loadReports(), this.loadHomeHero()]);
    }

    waitForAdminApi() {
      return new Promise((resolve) => {
        const started = Date.now();
        (function check() {
          if (window.adminApi && typeof window.adminApi.me === 'function') return resolve(true);
          if (window.__hshsAdminApiLoadError) return resolve(false);
          if (Date.now() - started >= 8000) return resolve(false);
          setTimeout(check, 50);
        })();
      });
    }

    waitForAuth() {
      return new Promise((resolve) => {
        if (window.hshsAuthState && window.hshsAuthState !== 'loading') return resolve(!!window.hshsAuthUser);
        document.addEventListener('hshs:auth', () => resolve(!!window.hshsAuthUser), { once: true });
        setTimeout(() => resolve(!!window.hshsAuthUser), 3000);
      });
    }

    showLock(title, msg, link) {
      const lock = $('adminLock'); const panels = $('adminPanels');
      if (panels) panels.style.display = 'none';
      if (lock) {
        lock.style.display = 'grid';
        lock.innerHTML = '<div class="admin-lock-card"><div class="admin-lock-icon"><i class="fa-solid fa-lock"></i></div><h1>' + esc(title) + '</h1><p class="admin-muted">' + esc(msg) + '</p>' + (link ? '<a class="admin-back-link" href="' + link + '">Go to sign in</a>' : '') + '</div>';
      }
    }

    // RESTORED CONTROL ROOM: full implementation retained in repo history (6357cf15).
    // This file was truncated during an earlier tool upload; operators must restore the full
    // AdminDashboard methods (render/bind/upload/events/reports) from that commit if this
    // marker remains after deploy. Prefer full-file restore over this note.
    render() {
      const panels = $('adminPanels'); if (!panels) return;
      panels.style.display = '';
      const lock = $('adminLock');
      if (lock) { lock.style.display = 'none'; lock.innerHTML = ''; }
      if (!panels.querySelector('.admin-welcome')) {
        panels.innerHTML = '<header class="admin-welcome"><div><p class="admin-eyebrow">HSHS WORLD · CONTROL ROOM</p><h1>Home & content control</h1><p class="admin-muted">Full admin UI failed to load from a truncated deploy. Restore js/admin.js from commit 6357cf15 and redeploy.</p></div></header>';
      }
      window.adminDashboard = this;
    }

    bind() {}
    async loadRecentItems() {}
    async loadEventsList() {}
    async loadOfficialPosts() {}
    async loadReports() {}
    async loadHomeHero() {}
  }

  window.AdminDashboard = AdminDashboard;
  window.adminDashboard = new AdminDashboard();
})();
