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
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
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
        this.showLock('Admin service unavailable', 'The admin verification service did not load. Refresh the page and try again.', null);
        return;
      }
      let me;
      try {
        me = await window.adminApi.me();
      } catch (e) {
        if (run !== this.initSequence) return;
        this.isAdmin = false;
        this.authorizedUid = '';
        this.showLock('Admin access check failed', (e && e.message) || 'The server could not verify this account.', null);
        return;
      }
      if (run !== this.initSequence) return;
      if (!me || me.admin !== true) {
        this.isAdmin = false;
        this.authorizedUid = '';
        this.showLock('You do not have permission', 'Your account is signed in, but the server has not approved it for admin access.', null);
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
          if (Date.now() - started >= 3000) return resolve(false);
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

    catOptions() { return CATEGORIES.map(c => '<option value="' + c.id + '">' + esc(c.label) + '</option>').join(''); }
    classOptions() { return CLASSES.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join(''); }

    render() {
      const panels = $('adminPanels'); if (!panels) return;
      panels.style.display = '';
      const lock = $('adminLock');
      if (lock) { lock.style.display = 'none'; lock.innerHTML = ''; }
      panels.innerHTML = [
        '<header class="admin-welcome"><div><p class="admin-eyebrow">HSHS WORLD · CONTROL ROOM</p><h1>Home & content control</h1><p class="admin-muted">Upload to Gallery, pin Featured Today, and manage events.</p></div>',
        '<button class="admin-btn admin-btn-quiet" id="adminRefresh" type="button"><i class="fa-solid fa-rotate"></i> Refresh</button></header>',
        '<nav class="admin-tabs" aria-label="Admin sections"><button type="button" class="is-active" id="adminControlTab">Control room</button><button type="button" id="adminReportsTab">Reports</button></nav>',
        '<section class="admin-stat-grid">',
        '<article class="admin-stat"><p>Posts</p><strong id="adminPostCount">0</strong><small>Latest</small></article>',
        '<article class="admin-stat"><p>Photos</p><strong id="adminPhotoCount">0</strong><small>Gallery</small></article>',
        '<article class="admin-stat"><p>Videos</p><strong id="adminVideoCount">0</strong><small>Videos</small></article>',
        '<article class="admin-stat"><p>Events</p><strong id="adminEventCount">0</strong><small>Calendar</small></article></section>',
        '<section class="admin-panel" style="margin-bottom:18px"><div class="admin-panel-head"><div><p class="admin-eyebrow">UPLOAD</p><h2>Post · Photo · Video</h2>',
        '<p class="admin-muted">Check Feature on Home to pin Featured Today in the same write.</p></div></div>',
        '<form class="admin-event-form" id="adminUploadForm">',
        '<div class="admin-form-row" style="gap:8px;flex-wrap:wrap">',
        '<label>Destination<select id="upTarget"><option value="posts">Post</option><option value="photos">Photo</option><option value="videos">Video</option></select></label>',
        '<label>Category<select id="upCategory">' + this.catOptions() + '</select></label>',
        '<label>Class<select id="upClass">' + this.classOptions() + '</select></label><label>Event<select id="upEvent"><option value="">No event</option></select></label></div>',
        '<label>Title<input id="upTitle" placeholder="Title" maxlength="200"></label>',
        '<label>Description<textarea id="upDesc" placeholder="Caption or announcement" rows="3" maxlength="2000"></textarea></label>',
        '<label>File<input id="upFile" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label>',
        '<label id="upPosterWrap" style="display:none">Poster (optional)<input id="upPoster" type="file" accept="image/jpeg,image/png,image/webp"></label>',
        '<label style="display:flex;align-items:center;gap:8px;margin:8px 0"><input type="checkbox" id="upFeature"> Feature on Home</label>',
        '<div id="upProgress" style="display:none;height:6px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden;margin:8px 0"><div id="upProgressBar" style="height:100%;width:0%;background:#2563eb"></div></div>',
        '<div class="admin-form-row"><button type="button" id="upDraftBtn" class="admin-btn admin-btn-quiet">Save draft</button>',
        '<button type="button" id="upPublishBtn" class="admin-btn admin-btn-primary">Publish</button></div>',
        '<p id="upFeedback" class="admin-feedback"></p></form></section>',
        '<div class="admin-work-grid"><section class="admin-panel"><div class="admin-panel-head"><div><p class="admin-eyebrow">HOMEPAGE</p><h2>Featured Today</h2><p class="admin-muted">Pin, edit, or remove what shows on Home.</p></div></div>',
        '<div id="recentItems" class="admin-item-list"><div class="admin-empty">Loading…</div></div>',
        '<details class="admin-manual-pin"><summary>Pin by item ID</summary><div class="admin-inline-form">',
        '<input id="pinId" placeholder="Item ID"><select id="pinCol"><option value="posts">posts</option><option value="photos">photos</option><option value="videos">videos</option></select>',
        '<button id="pinBtn" class="admin-btn admin-btn-primary" type="button">Pin</button><button id="unpinBtn" class="admin-btn admin-btn-quiet" type="button">Unpin</button></div></details></section>',
        '<section class="admin-panel"><div class="admin-panel-head"><div><p class="admin-eyebrow">CALENDAR</p><h2>Upcoming Events</h2></div></div>',
        '<form class="admin-event-form" id="adminEventForm"><label>Event name<input id="evTitle" maxlength="160" required></label>',
        '<div class="admin-form-row"><label>Date<input id="evDate" type="date" required></label><label>Location<input id="evPlace" maxlength="160" placeholder="Campus"></label></div>',
        '<label>Event description<textarea id="evDescription" rows="3" maxlength="2000" placeholder="What is happening? Add details students should know."></textarea></label>',
        '<label>Cover image (optional)<input id="evCover" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="evCoverPreview" class="admin-event-cover-preview"></div>',
        '<div class="admin-form-row"><button class="admin-btn admin-btn-primary" id="evSaveBtn" type="submit">Create event</button><button class="admin-btn admin-btn-quiet" id="evCancelEdit" type="button" style="display:none">Cancel edit</button></div><p id="adminFeedback" class="admin-feedback"></p></form>',
        '<div id="eventsList" class="admin-event-list"><div class="admin-empty">Loading…</div></div></section></div>',
        '<section class="admin-panel" style="margin-top:18px"><div class="admin-panel-head"><div><p class="admin-eyebrow">OFFICIAL</p><h2>Official posts</h2></div></div>',
        '<div id="officialList" class="admin-item-list"><div class="admin-empty">Loading…</div></div></section>',
        '<section class="admin-panel admin-reports-panel" id="adminReportsPanel" style="margin-top:18px"><div class="admin-panel-head"><div><p class="admin-eyebrow">COMMUNITY SAFETY</p><h2>Reports</h2><p class="admin-muted">Review reports and hide or remove content when needed.</p></div><button type="button" class="admin-btn admin-btn-quiet" id="adminReportsRefresh">Refresh reports</button></div>',
        '<div id="adminReportsList" class="admin-report-list"><div class="admin-empty">Loading reports…</div></div></section>',
        '<section class="admin-panel home-hero-admin" id="homeHeroAdmin"><div class="admin-panel-head"><div><p class="admin-eyebrow">HOMEPAGE PERSONALIZATION</p><h2>Hero pictures</h2><p class="admin-muted">Choose up to 8 images. Enabled pictures rotate in the Home Hero. Uploads use the existing R2 pipeline; removing a slide does not delete its stored R2 file.</p></div></div>',
        '<div class="home-hero-upload-row"><input id="homeHeroFiles" type="file" accept="image/jpeg,image/png,image/webp" multiple><button type="button" class="admin-btn admin-btn-primary" id="homeHeroUpload">Upload pictures</button><button type="button" class="admin-btn admin-btn-quiet" id="homeHeroSave">Save changes</button></div>',
        '<p class="admin-feedback" id="homeHeroFeedback" role="status" aria-live="polite"></p><div class="home-hero-slides" id="homeHeroSlides"><div class="admin-empty">Loading Hero settings…</div></div></section>'
      ].join('');
      this.syncUploadUi();
    }

    syncUploadUi() {
      const target = ($('upTarget') && $('upTarget').value) || 'posts';
      this.uploadTarget = target;
      const draft = $('upDraftBtn'); if (draft) draft.style.display = target === 'posts' ? '' : 'none';
      const poster = $('upPosterWrap'); if (poster) poster.style.display = target === 'videos' ? '' : 'none';
      const file = $('upFile');
      if (file) {
        if (target === 'photos') file.accept = 'image/jpeg,image/png,image/webp';
        else if (target === 'videos') file.accept = 'video/mp4,video/webm';
        else file.accept = 'image/jpeg,image/png,image/webp,video/mp4,video/webm';
      }
      const pub = $('upPublishBtn'); if (pub) pub.textContent = target === 'posts' ? 'Publish' : 'Upload';
    }

    bind() {
      $('adminRefresh') && $('adminRefresh').addEventListener('click', () => this.init());
      $('adminReportsRefresh') && $('adminReportsRefresh').addEventListener('click', () => this.loadReports());
      $('adminReportsTab') && $('adminReportsTab').addEventListener('click', () => {
        $('adminReportsTab').classList.add('is-active'); $('adminControlTab') && $('adminControlTab').classList.remove('is-active');
        $('adminReportsPanel') && $('adminReportsPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      $('adminControlTab') && $('adminControlTab').addEventListener('click', () => {
        $('adminControlTab').classList.add('is-active'); $('adminReportsTab') && $('adminReportsTab').classList.remove('is-active');
        $('adminPanels') && $('adminPanels').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      $('pinBtn') && $('pinBtn').addEventListener('click', () => this.pinItem(true));
      $('unpinBtn') && $('unpinBtn').addEventListener('click', () => this.pinItem(false));
      $('adminEventForm') && $('adminEventForm').addEventListener('submit', (e) => { e.preventDefault(); this.addEvent(); });
      $('evCancelEdit') && $('evCancelEdit').addEventListener('click', () => this.resetEventForm());
      $('evCover') && $('evCover').addEventListener('change', () => this.previewEventCover());
      $('eventsList') && $('eventsList').addEventListener('click', (e) => this.handleEventAction(e));
      $('upTarget') && $('upTarget').addEventListener('change', () => this.syncUploadUi());
      $('upDraftBtn') && $('upDraftBtn').addEventListener('click', () => this.submitUpload('draft'));
      $('upPublishBtn') && $('upPublishBtn').addEventListener('click', () => this.submitUpload('published'));
      $('homeHeroUpload') && $('homeHeroUpload').addEventListener('click', () => this.uploadHomeHero());
      $('homeHeroSave') && $('homeHeroSave').addEventListener('click', () => this.saveHomeHero());
      $('homeHeroSlides') && $('homeHeroSlides').addEventListener('click', (e) => this.handleHeroSlideAction(e));
      $('homeHeroSlides') && $('homeHeroSlides').addEventListener('change', (e) => this.handleHeroSlideChange(e));
    }

    async loadHomeHero() {
      const box = $('homeHeroSlides');
      if (!box || !window.adminApi || !window.adminApi.getHomeHero) return;
      if (box) box.innerHTML = '<div class="admin-empty">Loading Hero settings…</div>';
      try {
        const result = await window.adminApi.getHomeHero();
        this.heroSlides = Array.isArray(result && result.slides) ? result.slides.slice(0, 8) : [];
        this.renderHomeHeroSlides();
        this.setFeedback('homeHeroFeedback', this.heroSlides.length ? 'Loaded saved Hero pictures.' : 'No custom pictures yet. The current Home Hero will remain as fallback.', true);
      } catch (error) {
        this.heroSlides = [];
        this.renderHomeHeroSlides();
        this.setFeedback('homeHeroFeedback', 'Could not load settings: ' + (error.message || 'Unavailable'), false);
      }
    }

    renderHomeHeroSlides() {
      const box = $('homeHeroSlides');
      if (!box) return;
      if (!this.heroSlides.length) {
        box.innerHTML = '<div class="admin-empty">No custom Hero pictures. The default Home Hero is still active.</div>';
        return;
      }
      box.innerHTML = this.heroSlides.map((slide, index) => '<article class="home-hero-slide" data-slide-index="' + index + '">' +
        '<img src="' + esc(slide.url || '') + '" alt="' + esc(slide.alt || 'Hero picture preview') + '" loading="lazy">' +
        '<div class="home-hero-slide-controls"><label class="home-hero-enabled"><input type="checkbox" data-hero-field="enabled" data-index="' + index + '"' + (slide.enabled === true ? ' checked' : '') + '> Active</label>' +
        '<input class="home-hero-alt" type="text" maxlength="120" placeholder="Image description (optional)" value="' + esc(slide.alt || '') + '" data-hero-field="alt" data-index="' + index + '">' +
        '<div class="home-hero-actions"><button type="button" data-hero-action="up" data-index="' + index + '"' + (index === 0 ? ' disabled' : '') + '>↑</button><button type="button" data-hero-action="down" data-index="' + index + '"' + (index === this.heroSlides.length - 1 ? ' disabled' : '') + '>↓</button><button type="button" data-hero-action="remove" data-index="' + index + '" class="home-hero-remove">Remove</button></div></div></article>').join('');
    }

    handleHeroSlideAction(event) {
      const button = event.target.closest('[data-hero-action]');
      if (!button) return;
      const index = Number(button.getAttribute('data-index'));
      const action = button.getAttribute('data-hero-action');
      if (!Number.isInteger(index) || !this.heroSlides[index]) return;
      if (action === 'remove') this.heroSlides.splice(index, 1);
      else if (action === 'up' && index > 0) [this.heroSlides[index - 1], this.heroSlides[index]] = [this.heroSlides[index], this.heroSlides[index - 1]];
      else if (action === 'down' && index < this.heroSlides.length - 1) [this.heroSlides[index + 1], this.heroSlides[index]] = [this.heroSlides[index], this.heroSlides[index + 1]];
      this.renderHomeHeroSlides();
    }

    handleHeroSlideChange(event) {
      const input = event.target.closest('[data-hero-field]');
      if (!input) return;
      const index = Number(input.getAttribute('data-index'));
      if (!this.heroSlides[index]) return;
      const field = input.getAttribute('data-hero-field');
      this.heroSlides[index][field] = field === 'enabled' ? !!input.checked : String(input.value || '').slice(0, 120);
    }

    async uploadHomeHero() {
      const input = $('homeHeroFiles');
      const files = Array.from(input && input.files || []);
      if (!files.length) { this.setFeedback('homeHeroFeedback', 'Choose one or more pictures first.', false); return; }
      if (this.heroBusy) return;
      if (this.heroSlides.length + files.length > 8) { this.setFeedback('homeHeroFeedback', 'The Hero can contain up to 8 pictures.', false); return; }
      if (files.some(file => !/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size > 20 * 1024 * 1024)) {
        this.setFeedback('homeHeroFeedback', 'Use JPG, PNG or WebP images under 20 MB each.', false); return;
      }
      if (!window.HshsStorage || typeof window.HshsStorage.uploadAdmin !== 'function') {
        this.setFeedback('homeHeroFeedback', 'Admin R2 upload is unavailable. Refresh and try again.', false); return;
      }
      this.heroBusy = true;
      const button = $('homeHeroUpload'); if (button) button.disabled = true;
      this.setFeedback('homeHeroFeedback', 'Uploading ' + files.length + ' picture(s)…');
      try {
        for (const file of files) {
          const uploaded = await window.HshsStorage.uploadAdmin(file);
          if (!uploaded || !uploaded.key || !uploaded.url) throw new Error('Upload did not return a valid R2 image.');
          this.heroSlides.push({ key: uploaded.key, url: uploaded.url, alt: file.name.slice(0, 120), enabled: true, order: this.heroSlides.length });
          this.renderHomeHeroSlides();
        }
        if (input) input.value = '';
        this.renderHomeHeroSlides();
        await this.saveHomeHero(true);
      } catch (error) {
        this.renderHomeHeroSlides();
        this.setFeedback('homeHeroFeedback', 'Upload failed: ' + (error.message || 'Please try again.'), false);
      } finally {
        this.heroBusy = false;
        if (button) button.disabled = false;
      }
    }

    async saveHomeHero(silent) {
      if (this.heroBusy && !silent) return;
      if (!window.adminApi || typeof window.adminApi.saveHomeHero !== 'function') {
        this.setFeedback('homeHeroFeedback', 'Admin API unavailable.', false); return;
      }
      const slides = this.heroSlides.map((slide, index) => ({ key: slide.key, url: slide.url, alt: slide.alt || '', enabled: slide.enabled === true, order: index }));
      if (slides.some(slide => !slide.key || !slide.url)) { this.setFeedback('homeHeroFeedback', 'Remove invalid slide entries before saving.', false); return; }
      this.heroBusy = true;
      const button = $('homeHeroSave'); if (button) button.disabled = true;
      if (!silent) this.setFeedback('homeHeroFeedback', 'Saving…');
      try {
        const result = await window.adminApi.saveHomeHero(slides);
        this.heroSlides = Array.isArray(result && result.slides) ? result.slides : slides;
        this.renderHomeHeroSlides();
        this.setFeedback('homeHeroFeedback', 'Saved. Home Hero will use the active pictures.', true);
      } catch (error) {
        this.setFeedback('homeHeroFeedback', 'Save failed: ' + (error.message || 'Please try again.'), false);
      } finally {
        this.heroBusy = false;
        if (button) button.disabled = false;
      }
    }

    setFeedback(id, msg, ok) {
      const el = $(id); if (!el) return;
      el.textContent = msg || '';
      el.className = 'admin-feedback' + (ok === true ? ' is-success' : ok === false ? ' is-error' : '');
    }

    setProgress(pct) {
      const wrap = $('upProgress'); const bar = $('upProgressBar');
      if (!wrap || !bar) return;
      if (pct == null) { wrap.style.display = 'none'; bar.style.width = '0%'; return; }
      wrap.style.display = 'block'; bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
    }

    async submitUpload(status) {
      const target = ($('upTarget') && $('upTarget').value) || 'posts';
      const title = (($('upTitle') && $('upTitle').value) || '').trim();
      const description = (($('upDesc') && $('upDesc').value) || '').trim();
      const category = ($('upCategory') && $('upCategory').value) || 'events';
      const class_tag = ($('upClass') && $('upClass').value) || 'Campus';
      const feature = !!($('upFeature') && $('upFeature').checked);
      const file = $('upFile') && $('upFile').files && $('upFile').files[0];
      const poster = $('upPoster') && $('upPoster').files && $('upPoster').files[0];
      if (target === 'photos' && !file) { this.setFeedback('upFeedback', 'Photo requires an image (jpeg, png, webp)', false); return; }
      if (target === 'videos' && !file) { this.setFeedback('upFeedback', 'Video requires mp4 or webm', false); return; }
      if (target === 'posts' && !description && !file) { this.setFeedback('upFeedback', 'Add text or media', false); return; }
      if (this.busy) return;
      this.busy = true; this.setFeedback('upFeedback', 'Uploading…');
      var files = [file, poster].filter(Boolean);
      var fileCount = Math.max(1, files.length);
      var progress = window.HshsLoading && HshsLoading.show
        ? HshsLoading.show({ size: 'md', message: 'Preparing', percent: 0, cancelable: false })
        : { set: function (p) { this.setProgress && this.setProgress(p); }.bind(this), done: function () {}, fail: function () {}, hide: function () {} };
      try {
        let media_key = '', image_url = '', video_url = '', thumbnail_url = '', poster_key = '';
        let width = null, height = null;
        var fileIndex = 0;
        function onFileProgress(info, index) {
          var local = Number(info && info.percent) || 0;
          var overall = Math.round(((index - 1) + (local / 100)) / fileCount * 96);
          var label = fileCount > 1
            ? 'File ' + index + ' of ' + fileCount + ' - ' + local + '%'
            : (window.HshsLoading && HshsLoading.stageWord ? HshsLoading.stageWord(info && info.stage) : 'Uploading');
          progress.set(overall, label);
          this.setProgress(overall);
        }
        if (file && window.HshsStorage) {
          fileIndex += 1;
          const up = window.HshsStorage.uploadAdmin
            ? await window.HshsStorage.uploadAdmin(file, { onProgress: function (info) { onFileProgress.call(this, info, fileIndex); }.bind(this) })
            : await window.HshsStorage.upload(file, { kind: file.type.indexOf('video/') === 0 ? 'video' : 'photo', onProgress: function (info) { onFileProgress.call(this, info, fileIndex); }.bind(this) });
          media_key = up.key || '';
          width = Number(up.width) > 0 ? Number(up.width) : null;
          height = Number(up.height) > 0 ? Number(up.height) : null;
          if (file.type.indexOf('video/') === 0) video_url = up.url; else { image_url = up.url; thumbnail_url = up.url; }
        }
        if (poster && window.HshsStorage) {
          fileIndex += 1;
          const up2 = window.HshsStorage.uploadAdmin
            ? await window.HshsStorage.uploadAdmin(poster, { onProgress: function (info) { onFileProgress.call(this, info, fileIndex); }.bind(this) })
            : await window.HshsStorage.upload(poster, { kind: 'photo', onProgress: function (info) { onFileProgress.call(this, info, fileIndex); }.bind(this) });
          poster_key = up2.key || ''; thumbnail_url = up2.url;
        }
        const payload = {
          target, title: title || (target === 'posts' ? 'Untitled' : target === 'photos' ? 'Photo' : 'Video'),
          description, category, class_tag, media_key, image_url, video_url, thumbnail_url, poster_key, width, height, feature,
          status: target === 'posts' ? status : 'published',
          type: file && file.type.indexOf('video/') === 0 ? 'video' : 'photo',
          event_id: ($('upEvent') && $('upEvent').value) || null
        };
        this.setProgress(97);
        progress.set(97, 'Saving');
        if (!window.adminApi || typeof window.adminApi.createContent !== 'function') throw new Error('Admin API unavailable');
        const saved = await window.adminApi.createContent(payload);
        if (!saved) throw new Error('Worker did not return the saved record');
        this.setProgress(100);
        progress.done('Done');
        progress.hide();
        if ($('upTitle')) $('upTitle').value = ''; if ($('upDesc')) $('upDesc').value = '';
        if ($('upFile')) $('upFile').value = ''; if ($('upPoster')) $('upPoster').value = '';
        if ($('upFeature')) $('upFeature').checked = false;
        if ($('upEvent')) $('upEvent').value = '';
        this.setFeedback('upFeedback', status === 'draft' ? 'Draft saved' : 'Published — check Home Featured', true);
        await Promise.all([this.loadRecentItems(), this.loadOfficialPosts()]);
      } catch (e) {
        this.setFeedback('upFeedback', e.message || 'Could not save', false);
        if (progress && progress.fail) progress.fail(e.message || 'Could not save');
      } finally {
        this.busy = false; this.setProgress(null);
      }
    }

    async loadReports() {
      const box = $('adminReportsList');
      if (!box || !window.adminApi || typeof window.adminApi.listReports !== 'function') return;
      box.innerHTML = '<div class="admin-empty">Loading reports…</div>';
      try {
        const response = await window.adminApi.listReports();
        const reports = Array.isArray(response && response.reports) ? response.reports : [];
        if (!reports.length) { box.innerHTML = '<div class="admin-empty">No open reports. You are all caught up.</div>'; return; }
        const reasonLabels = { inappropriate: 'Inappropriate content', bullying: 'Bullying or harassment', private_info: 'Private information', spam: 'Spam', other: 'Something else' };
        box.innerHTML = reports.map(report => {
          const item = report.item || null;
          const table = ALLOWED.has(report.item_table) ? report.item_table : '';
          const thumb = safeMediaUrl(report.thumbnail || (item && (item.thumbnail_url || item.image_url || item.image)) || '');
          const title = report.title || (item && (item.title || item.description)) || 'Content unavailable';
          const created = report.created_at ? new Date(report.created_at).toLocaleString() : '';
          const unavailable = !item || !table;
          return '<article class="admin-report-row" data-report-id="' + esc(report.id) + '">' +
            (thumb ? '<img class="admin-report-thumb" src="' + esc(thumb) + '" alt="">' : '<span class="admin-report-thumb admin-report-placeholder"><i class="fa-solid fa-flag"></i></span>') +
            '<div class="admin-report-copy"><strong>' + esc(title) + '</strong><small>' + esc(table || report.item_table) + ' · ' + esc(reasonLabels[report.reason] || report.reason) + (created ? ' · ' + esc(created) : '') + '</small>' +
            (report.note ? '<p>' + esc(report.note) + '</p>' : '') + '</div>' +
            '<div class="admin-report-actions"><button type="button" class="admin-btn admin-btn-primary" data-report-action="hide" data-table="' + esc(table) + '" data-item-id="' + esc(report.item_id) + '"' + (unavailable ? ' disabled' : '') + '>Hide</button>' +
            '<button type="button" class="admin-btn admin-btn-danger" data-report-action="delete" data-table="' + esc(table) + '" data-item-id="' + esc(report.item_id) + '"' + (unavailable ? ' disabled' : '') + '>Delete</button>' +
            '<button type="button" class="admin-btn admin-btn-quiet" data-report-action="dismiss" data-report-id="' + esc(report.id) + '">Dismiss</button></div></article>';
        }).join('');
        box.querySelectorAll('[data-report-action]').forEach(button => {
          button.addEventListener('click', () => this.handleReportAction(button));
        });
      } catch (error) {
        box.innerHTML = '<div class="admin-empty">Could not load reports: ' + esc(error && error.message || 'Try again') + '</div>';
      }
    }

    async handleReportAction(button) {
      if (this.busy || !window.adminApi) return;
      const action = button.getAttribute('data-report-action');
      const row = button.closest('.admin-report-row');
      const reportId = (row && row.getAttribute('data-report-id')) || button.getAttribute('data-report-id');
      const table = button.getAttribute('data-table');
      const itemId = button.getAttribute('data-item-id');
      if (!reportId) return;
      if (action === 'delete' && !window.confirm('Delete this content and its stored media? This cannot be undone.')) return;
      this.busy = true;
      button.disabled = true;
      try {
        if (action === 'hide') {
          await window.adminApi.updateContent(table, itemId, { status: 'hidden' });
          await window.adminApi.updateReport(reportId, 'actioned');
        } else if (action === 'delete') {
          await window.adminApi.deleteContent(table, itemId);
          await window.adminApi.updateReport(reportId, 'actioned');
        } else if (action === 'dismiss') {
          await window.adminApi.updateReport(reportId, 'dismissed');
        }
        await this.loadReports();
        if (action !== 'dismiss') await this.loadRecentItems();
      } catch (error) {
        this.setFeedback('adminFeedback', error && error.message || 'Could not update report', false);
        button.disabled = false;
      } finally {
        this.busy = false;
      }
    }

    async loadRecentItems() {
      const box = $('recentItems'); if (!box) return;
      if (!window.db) { box.innerHTML = '<div class="admin-empty">Database is not available yet.</div>'; return; }
      try {
        const [posts, photos, videos] = await Promise.all([
          window.db.getPosts ? window.db.getPosts(8, 0) : [],
          window.db.getPhotos ? window.db.getPhotos(8, 0) : [],
          window.db.getVideos ? window.db.getVideos(6, 0) : []
        ]);
        this.items = [].concat(
          (posts || []).map(i => Object.assign({}, i, { _col: 'posts' })),
          (photos || []).map(i => Object.assign({}, i, { _col: 'photos' })),
          (videos || []).map(i => Object.assign({}, i, { _col: 'videos' }))
        ).slice(0, 12);
        if ($('adminPostCount')) $('adminPostCount').textContent = String((posts || []).length);
        if ($('adminPhotoCount')) $('adminPhotoCount').textContent = String((photos || []).length);
        if ($('adminVideoCount')) $('adminVideoCount').textContent = String((videos || []).length);
        if (!this.items.length) { box.innerHTML = '<div class="admin-empty">No content yet.</div>'; return; }
        box.innerHTML = this.items.map(it => {
          const pinned = !!it.featured;
          const media = safeMediaUrl(it.image_url || it.imageUrl || it.thumbnail_url || it.image || '');
          return '<article class="admin-item-row" data-id="' + esc(it.id) + '" data-col="' + it._col + '">' +
            (media ? '<span class="admin-type-icon" style="background-image:url(\'' + esc(media) + '\');background-size:cover"></span>' :
              '<span class="admin-type-icon"><i class="fa-solid ' + (it._col === 'videos' ? 'fa-film' : 'fa-image') + '"></i></span>') +
            '<div class="admin-item-copy"><strong>' + esc(it.title || 'Untitled') + '</strong><small>' + esc(it._col) + (pinned ? ' · on Home' : '') + '</small></div>' +
            '<button class="admin-btn ' + (pinned ? 'admin-btn-quiet' : 'admin-btn-primary') + ' admin-pin-one" type="button" data-id="' + esc(it.id) + '" data-col="' + it._col + '" data-featured="' + (pinned ? '1' : '0') + '">' + (pinned ? 'Unpin Home' : 'Pin Home') + '</button>' +
            '<button class="admin-icon-btn admin-edit-one" type="button" data-id="' + esc(it.id) + '" data-col="' + it._col + '" title="Edit title"><i class="fa-solid fa-pen"></i></button>' +
            '<button class="admin-icon-btn admin-del-one" type="button" data-id="' + esc(it.id) + '" data-col="' + it._col + '" title="Delete"><i class="fa-solid fa-trash"></i></button></article>';
        }).join('');
        box.querySelectorAll('.admin-pin-one').forEach(btn => {
          btn.addEventListener('click', () => { if ($('pinId')) $('pinId').value = btn.dataset.id; if ($('pinCol')) $('pinCol').value = btn.dataset.col; this.pinItem(btn.dataset.featured !== '1'); });
        });
        box.querySelectorAll('.admin-edit-one').forEach(btn => {
          btn.addEventListener('click', () => this.editItem(btn.dataset.id, btn.dataset.col));
        });
        box.querySelectorAll('.admin-del-one').forEach(btn => {
          btn.addEventListener('click', () => this.deleteItem(btn.dataset.id, btn.dataset.col));
        });
      } catch (e) { box.innerHTML = '<div class="admin-empty">Could not load items.</div>'; }
    }

    async pinItem(featured) {
      const id = (($('pinId') && $('pinId').value) || '').trim();
      const col = ($('pinCol') && $('pinCol').value) || 'posts';
      if (!id || !ALLOWED.has(col) || this.busy) return;
      this.busy = true;
      try {
        if (!window.adminApi || typeof window.adminApi.feature !== 'function') throw new Error('Admin API unavailable');
        await window.adminApi.feature(id, featured, col);
        await this.loadRecentItems();
        this.setFeedback('adminFeedback', featured ? 'Pinned on Home' : 'Removed from Home', true);
      } catch (e) { this.setFeedback('adminFeedback', e.message || 'Could not update', false); }
      finally { this.busy = false; }
    }

    async editItem(id, col) {
      const it = this.items.find(x => String(x.id) === String(id) && x._col === col);
      const title = prompt('Title for home / feed', (it && it.title) || '');
      if (title == null) return;
      const description = prompt('Description / caption', (it && (it.description || it.caption)) || '');
      if (description == null) return;
      try {
        if (!window.adminApi || typeof window.adminApi.updateContent !== 'function') throw new Error('Admin API unavailable');
        await window.adminApi.updateContent(col, id, { title: title.trim().slice(0, 200), description: description.trim().slice(0, 2000) });
        await this.loadRecentItems();
        this.setFeedback('upFeedback', 'Updated for home', true);
      } catch (e) {
        this.setFeedback('upFeedback', (e && e.message) || 'Could not edit', false);
      }
    }

    async deleteItem(id, col) {
      if (!confirm('Delete this item from the site?')) return;
      try {
        if (!window.adminApi || typeof window.adminApi.deleteContent !== 'function') throw new Error('Admin API unavailable');
        await window.adminApi.deleteContent(col, id);
        await this.loadRecentItems();
        this.setFeedback('upFeedback', 'Deleted', true);
      } catch (e) {
        this.setFeedback('upFeedback', (e && e.message) || 'Could not delete', false);
      }
    }

    async addEvent() {
      const title = (($('evTitle') && $('evTitle').value) || '').trim();
      const date = ($('evDate') && $('evDate').value) || '';
      const place = (($('evPlace') && $('evPlace').value) || '').trim();
      const description = (($('evDescription') && $('evDescription').value) || '').trim();
      const coverFile = $('evCover') && $('evCover').files && $('evCover').files[0];
      if (!title || !date || this.busy) return;
      this.busy = true;
      try {
        if (!window.adminApi || typeof window.adminApi.createEvent !== 'function') throw new Error('Admin API unavailable');
        let cover_url = $('evCoverPreview') && $('evCoverPreview').dataset.url || '';
        if (coverFile) {
          if (!/^image\/(jpeg|png|webp)$/i.test(coverFile.type) || coverFile.size > 20 * 1024 * 1024) throw new Error('Cover image must be JPG, PNG or WebP under 20 MB.');
          if (!window.HshsStorage || typeof window.HshsStorage.uploadAdmin !== 'function') throw new Error('Admin image upload is unavailable.');
          this.setFeedback('adminFeedback', 'Uploading event cover…');
          const upload = await window.HshsStorage.uploadAdmin(coverFile);
          if (!upload || !upload.url) throw new Error('Cover upload did not return an image URL.');
          cover_url = upload.url;
        }
        const payload = { title, date, location: place, description, cover_url };
        const wasEditing = !!this.editingEventId;
        if (wasEditing) await window.adminApi.updateEvent(this.editingEventId, payload);
        else await window.adminApi.createEvent(payload);
        this.resetEventForm();
        await this.loadEventsList(); this.setFeedback('adminFeedback', wasEditing ? 'Event updated' : 'Event created', true);
      } catch (e) { this.setFeedback('adminFeedback', e.message || 'Could not add event', false); }
      finally { this.busy = false; }
    }

    async loadEventsList() {
      const box = $('eventsList'); if (!box) return;
      try {
        const sb = window.supabase; if (!sb) { box.innerHTML = '<div class="admin-empty">Events need database.</div>'; return; }
        const { data, error } = await sb.from('events').select('*').order('date', { ascending: true }).limit(20);
        if (error) throw error;
        if ($('adminEventCount')) $('adminEventCount').textContent = String((data || []).length);
        if (!data || !data.length) { box.innerHTML = '<div class="admin-empty">No events yet.</div>'; return; }
        this.eventRecords = data;
        const eventSelect = $('upEvent');
        if (eventSelect) {
          const selected = eventSelect.value;
          eventSelect.innerHTML = '<option value="">No event</option>' + data.map(ev => '<option value="' + esc(ev.id) + '">' + esc(ev.title) + ' · ' + esc(ev.date) + '</option>').join('');
          if (selected && data.some(ev => String(ev.id) === selected)) eventSelect.value = selected;
        }
        box.innerHTML = data.map(ev => '<article class="admin-event-row"><div class="admin-event-copy"><strong>' + esc(ev.title || '') + '</strong><small>' + esc(ev.date || '') + (ev.location ? ' · ' + esc(ev.location) : '') + '</small><p>' + esc((ev.description || '').slice(0, 120)) + '</p></div><div class="admin-event-actions"><button class="admin-btn admin-btn-quiet" type="button" data-action="edit" data-id="' + esc(ev.id) + '">Edit</button><a class="admin-btn admin-btn-quiet" href="/events/?id=' + encodeURIComponent(ev.id) + '" target="_blank" rel="noopener">View</a><button class="admin-icon-btn" type="button" data-action="delete" data-id="' + esc(ev.id) + '" title="Delete"><i class="fa-solid fa-trash"></i></button></div></article>').join('');
      } catch (e) { box.innerHTML = '<div class="admin-empty">Could not load events.</div>'; }
    }

    previewEventCover() {
      const file = $('evCover') && $('evCover').files && $('evCover').files[0];
      const box = $('evCoverPreview');
      if (!box) return;
      if (!file) { box.innerHTML = ''; return; }
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) { box.innerHTML = '<p class="admin-feedback is-error">Use JPG, PNG or WebP.</p>'; return; }
      const url = URL.createObjectURL(file);
      box.innerHTML = '<img src="' + url + '" alt="Event cover preview">';
    }

    resetEventForm() {
      this.editingEventId = null;
      ['evTitle','evDate','evPlace','evDescription','evCover'].forEach(id => { if ($(id)) $(id).value = ''; });
      const preview = $('evCoverPreview'); if (preview) { preview.innerHTML = ''; delete preview.dataset.url; }
      if ($('evSaveBtn')) $('evSaveBtn').textContent = 'Create event';
      if ($('evCancelEdit')) $('evCancelEdit').style.display = 'none';
    }

    editEvent(id) {
      const ev = (this.eventRecords || []).find(item => String(item.id) === String(id));
      if (!ev) return;
      this.editingEventId = id;
      $('evTitle').value = ev.title || '';
      $('evDate').value = ev.date || '';
      $('evPlace').value = ev.location || '';
      $('evDescription').value = ev.description || '';
      const preview = $('evCoverPreview');
      if (preview) {
        preview.dataset.url = ev.cover_url || '';
        preview.innerHTML = ev.cover_url ? '<img src="' + esc(ev.cover_url) + '" alt="Current event cover">' : '';
      }
      if ($('evSaveBtn')) $('evSaveBtn').textContent = 'Save changes';
      if ($('evCancelEdit')) $('evCancelEdit').style.display = '';
      $('adminEventForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    async handleEventAction(event) {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      if (btn.dataset.action === 'edit') return this.editEvent(id);
      if (btn.dataset.action === 'delete') {
        if (!confirm('Delete this event? Event associations will be removed, but stored media files are not deleted.')) return;
        try {
          if (!window.adminApi || typeof window.adminApi.deleteEvent !== 'function') throw new Error('Admin API unavailable');
          await window.adminApi.deleteEvent(id);
          if (String(this.editingEventId) === String(id)) this.resetEventForm();
          await this.loadEventsList();
        } catch (e) { this.setFeedback('adminFeedback', e.message || 'Could not delete event', false); }
      }
    }

    async loadOfficialPosts() {
      const box = $('officialList'); if (!box) return;
      try {
        if (!window.adminApi || !window.adminApi.listPosts) {
          box.innerHTML = '<div class="admin-empty">Official list needs Worker admin routes.</div>';
          return;
        }
        const res = await window.adminApi.listPosts();
        this.official = res.posts || res || [];
        if (!this.official.length) { box.innerHTML = '<div class="admin-empty">No official posts yet.</div>'; return; }
        box.innerHTML = this.official.map(p => {
          const badge = p.status === 'draft' ? 'Draft' : 'Published';
          return '<article class="admin-item-row"><div class="admin-item-copy"><strong>' + esc(p.title || 'Untitled') + '</strong><small>' + badge + ' · ' + esc((p.description || '').slice(0, 60)) + '</small></div><button class="admin-btn admin-btn-quiet" data-id="' + esc(p.id) + '" data-action="toggle">' + (p.status === 'draft' ? 'Publish' : 'Unpublish') + '</button><button class="admin-icon-btn" data-id="' + esc(p.id) + '" data-action="delete" title="Delete"><i class="fa-solid fa-trash"></i></button></article>';
        }).join('');
        box.querySelectorAll('button').forEach(btn => {
          btn.addEventListener('click', () => this.handleOfficialAction(btn.dataset.id, btn.dataset.action));
        });
      } catch (e) { box.innerHTML = '<div class="admin-empty">Could not load official posts.</div>'; }
    }

    async handleOfficialAction(id, action) {
      if (action === 'delete' && !confirm('Delete this official post?')) return;
      try {
        if (action === 'delete') await window.adminApi.deleteContent('posts', id);
        else {
          const post = this.official.find(p => p.id === id);
          const next = post && post.status === 'draft' ? 'published' : 'draft';
          await window.adminApi.updateContent('posts', id, { status: next });
        }
        await this.loadOfficialPosts();
      } catch (e) { this.setFeedback('upFeedback', e.message || 'Action failed', false); }
    }
  }

  function boot() {
    if (window.adminDashboard) return;
    if (!$('adminPanels')) { setTimeout(boot, 100); return; }
    window.adminDashboard = new AdminDashboard();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
