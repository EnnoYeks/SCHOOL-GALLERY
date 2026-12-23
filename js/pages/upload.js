/**
 * HSHS World · Step-by-Step Upload Sequence (/upload)
 * 1) Media  ->  2) Preview & Edit  ->  3) Caption  ->  4) Post
 * Wired to real Firebase Auth, Cloudflare R2 (HshsStorage), and Supabase DB (window.db).
 */
(function () {
  'use strict';

  var MAX_PHOTOS = 10;
  var MAX_PHOTO_BYTES = 50 * 1024 * 1024;
  var MAX_VIDEO_BYTES = 100 * 1024 * 1024;
  var MAX_RECORD_SECONDS = 60;
  var DRAFT_KEY = 'hshs.upload.draft.v2';

  var PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  var VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];
  var PHOTO_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
  var VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)$/i;

  var DESTINATIONS = [
    { id: 'gallery', label: 'Gallery', hint: 'For You feed', kinds: ['photo', 'video'], page: '/gallery' },
    { id: 'photos', label: 'Photos', hint: 'Still moments', kinds: ['photo'], page: '/photos' },
    { id: 'vibe', label: 'Vibe', hint: 'Short vertical clips', kinds: ['video'], page: '/buzz' },
    { id: 'buzz', label: 'Buzz', hint: 'Campus videos', kinds: ['video'], page: '/videos' },
    { id: 'spotlight', label: 'Spotlight', hint: 'Featured wall', kinds: ['photo', 'video'], page: '/spotlight' },
    { id: 'memories', label: 'Memories', hint: 'Keep this day', kinds: ['photo', 'video'], page: '/memories' },
    { id: 'trending', label: 'Trending', hint: 'Rising on campus', kinds: ['photo', 'video'], page: '/trending' }
  ];
  var FEED_BOARD_IDS = ['gallery', 'spotlight', 'memories', 'trending'];

  var FILTER_CSS = {
    none: 'none',
    warm: 'sepia(0.22) saturate(1.22) contrast(1.04) brightness(1.03)',
    crisp: 'contrast(1.18) saturate(1.12) brightness(1.02)',
    mono: 'grayscale(1) contrast(1.12)',
    cool: 'hue-rotate(-14deg) saturate(0.95) brightness(1.02)',
    sunset: 'sepia(0.32) hue-rotate(-12deg) saturate(1.38) contrast(1.06)'
  };

  var CROP_RATIO = {
    original: 0,
    '1:1': 1,
    '4:5': 4 / 5,
    '16:9': 16 / 9,
    '9:16': 9 / 16
  };

  function $(id) {
    return document.getElementById(id);
  }

  var dom = {
    announcer: $('upAnnouncer'),
    backLink: $('upBackLink'),
    topTitle: $('upTopTitle'),
    railFill: $('upRailFill'),
    account: $('upAccount'),
    stepper: $('upStepper'),
    draftBar: $('upDraftBar'),
    restoreDraft: $('upRestoreDraft'),
    discardDraft: $('upDiscardDraft'),
    authBanner: $('upAuthBanner'),
    signInBtn: $('upSignInBtn'),
    alert: $('upAlert'),

    fileInput: $('upFileInput'),
    nativeCamInput: $('upNativeCamInput'),
    form: $('upForm'),

    step1: $('upStep1'),
    step2: $('upStep2'),
    step3: $('upStep3'),
    step4: $('upStep4'),

    dropzone: $('upDropzone'),
    browseBtn: $('upBrowseBtn'),
    cameraBtn: $('upCameraBtn'),

    stage: $('upStage'),
    previewImg: $('upPreviewImg'),
    previewVideo: $('upPreviewVideo'),
    removeActiveBtn: $('upRemoveActiveBtn'),

    photoEditor: $('upPhotoEditor'),
    filterStrip: $('upFilterStrip'),
    videoEditor: $('upVideoEditor'),
    coverThumb: $('upCoverThumb'),
    coverPlaceholder: $('upCoverPlaceholder'),
    coverTime: $('upCoverTime'),
    coverSlider: $('upCoverSlider'),
    captureCoverBtn: $('upCaptureCoverBtn'),

    queueWrap: $('upQueueWrap'),
    queueTitle: $('upQueueTitle'),
    addMoreBtn: $('upAddMoreBtn'),
    queueCameraBtn: $('upQueueCameraBtn'),
    clearAllBtn: $('upClearAllBtn'),
    queue: $('upQueue'),

    toCaptionBtn: $('upToCaptionBtn'),
    toPostBtn: $('upToPostBtn'),
    step4BackBtn: $('upStep4BackBtn'),

    captionPreviewStrip: $('upCaptionPreviewStrip'),
    postPreviewStrip: $('upPostPreviewStrip'),

    title: $('upTitle'),
    titleCount: $('upTitleCount'),
    caption: $('upCaption'),
    captionCount: $('upCaptionCount'),
    altText: $('upAltText'),
    altCount: $('upAltCount'),

    destGrid: $('upDestGrid'),
    destHint: $('upDestHint'),
    category: $('upCategory'),
    event: $('upEvent'),

    progressCard: $('upProgressCard'),
    progressTitle: $('upProgressTitle'),
    progressPct: $('upProgressPct'),
    progressBar: $('upProgressBar'),
    progressFill: $('upProgressFill'),
    progressDetail: $('upProgressDetail'),
    cancelBtn: $('upCancelBtn'),

    publishBtn: $('upPublishBtn'),
    publishLabel: $('upPublishLabel'),

    success: $('upSuccess'),
    successTitle: $('upSuccessTitle'),
    successCopy: $('upSuccessCopy'),
    viewPostLink: $('upViewPostLink'),
    uploadAnotherBtn: $('upUploadAnotherBtn'),

    camOverlay: $('upCamOverlay'),
    camCloseBtn: $('upCamCloseBtn'),
    camFlipBtn: $('upCamFlipBtn'),
    camStage: $('upCamStage'),
    camVideo: $('upCamVideo'),
    camFlash: $('upCamFlash'),
    camFocus: $('upCamFocus'),
    camTimer: $('upCamTimer'),
    camNote: $('upCamNote'),
    camLoading: $('upCamLoading'),
    camError: $('upCamError'),
    camErrorTitle: $('upCamErrorTitle'),
    camErrorCopy: $('upCamErrorCopy'),
    camNativeBtn: $('upCamNativeBtn'),
    camFallbackBtn: $('upCamFallbackBtn'),
    camRetryBtn: $('upCamRetryBtn'),
    camPickBtn: $('upCamPickBtn'),
    camShutterBtn: $('upCamShutterBtn'),
    camDeviceBtn: $('upCamDeviceBtn')
  };

  var state = {
    step: 1,
    items: [],
    activeId: null,
    destinations: new Set(['gallery']),
    publishing: false,
    abortController: null,
    lastMilestone: -1,
    draftTimer: null,
    pendingEventId: '',
    idSeq: 0,
    fromParam: '',
    // Camera
    camStream: null,
    camRecorder: null,
    camChunks: [],
    camMode: 'photo',
    camFacing: 'environment',
    camTimerId: null,
    camElapsed: 0,
    camRecording: false,
    camReady: false,
    camOpenToken: 0
  };

  /* ── Utilities ───────────────────────────────────────────── */

  function announce(msg) {
    if (!dom.announcer || !msg) return;
    dom.announcer.textContent = '';
    window.setTimeout(function () {
      if (dom.announcer) dom.announcer.textContent = msg;
    }, 30);
  }

  function showAlert(msg, kind) {
    if (!dom.alert) return;
    if (!msg) {
      dom.alert.hidden = true;
      dom.alert.textContent = '';
      dom.alert.className = 'up-alert';
      return;
    }
    dom.alert.hidden = false;
    dom.alert.textContent = msg;
    dom.alert.className = 'up-alert ' + (kind === 'ok' ? 'is-ok' : 'is-error');
    if (kind !== 'ok') announce(msg);
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function formatClock(seconds) {
    var s = Math.max(0, Math.floor(Number(seconds) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function revokeUrl(url) {
    if (url && /^blob:/i.test(url)) {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }
  }

  function destById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) {
      if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    }
    return null;
  }

  function currentKind() {
    if (!state.items.length) return null;
    return state.items[0].kind;
  }

  function activeItem() {
    if (!state.items.length) return null;
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === state.activeId) return state.items[i];
    }
    return state.items[0];
  }

  function titleFromCaption(caption) {
    var clean = String(caption || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    return clean.length > 72 ? clean.slice(0, 69).trim() + '…' : clean;
  }

  function friendlyTitleFromFile(name, kind) {
    var stem = String(name || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!stem || /^(capture|image|photo|video|img|vid)[ -]?\d*$/i.test(stem)) {
      return kind === 'video' ? 'Campus video' : 'Campus photo';
    }
    return stem.slice(0, 120);
  }

  /* ── Step Sequence Navigation ────────────────────────────── */

  function goToStep(stepNum, opts) {
    var target = Math.max(1, Math.min(4, Number(stepNum) || 1));
    if (target > 1 && !state.items.length) {
      target = 1;
    }
    if (state.publishing && target !== 4) return;

    var prevStep = state.step;
    var direction = target >= prevStep ? 'forward' : 'back';
    state.step = target;
    showAlert('', '');

    if (target !== 2 && dom.previewVideo) {
      try { dom.previewVideo.pause(); } catch (e) {}
    }

    var titles = ['', 'New post', 'Edit', 'Caption', 'Share'];
    if (dom.topTitle) dom.topTitle.textContent = titles[target] || 'New post';
    if (dom.railFill) dom.railFill.style.width = (target * 25) + '%';

    var panels = [dom.step1, dom.step2, dom.step3, dom.step4];
    panels.forEach(function (panel, i) {
      if (!panel) return;
      var active = i + 1 === target;
      panel.classList.remove('is-enter-forward', 'is-enter-back');
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
      if (active && !(opts && opts.silent)) {
        panel.classList.add(direction === 'back' ? 'is-enter-back' : 'is-enter-forward');
      }
    });

    if (dom.stepper) {
      dom.stepper.hidden = false;
    }

    if (target === 2 && state.items.length) {
      applyStagePreview(activeItem());
      renderQueue();
    } else if (target === 3) {
      renderSummaryStrip(dom.captionPreviewStrip, false);
    } else if (target === 4) {
      renderSummaryStrip(dom.postPreviewStrip, true);
      renderDestinations();
    }

    syncSubmitState();

    if (!(opts && opts.silent)) {
      var names = ['', 'Choose media', 'Preview and edit', 'Add a caption', 'Choose where to post'];
      announce('Step ' + target + ' of 4: ' + names[target] + '.');
      if (typeof window.scrollTo === 'function') {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
      }
    }
  }

  function renderSummaryStrip(targetEl, includeCaption) {
    if (!targetEl) return;
    var item = activeItem();
    if (!item) {
      targetEl.innerHTML = '';
      return;
    }
    var mediaHtml = item.kind === 'video'
      ? (item.coverPreviewUrl
          ? '<img src="' + item.coverPreviewUrl + '" alt="">'
          : '<video src="' + item.url + '" muted playsinline preload="metadata"></video>')
      : '<img src="' + item.url + '" alt="" class="up-filter-' + (item.filter || 'none') + '">';

    var countLabel = state.items.length === 1
      ? (item.kind === 'video' ? '1 video ready' : '1 photo ready')
      : (state.items.length + ' photos ready');

    var headline = includeCaption && dom.title && dom.title.value.trim()
      ? dom.title.value.trim()
      : countLabel;
    var subline = includeCaption && dom.caption && dom.caption.value.trim()
      ? dom.caption.value.trim()
      : (includeCaption ? countLabel : 'Tap Back in the steps above to change media.');

    targetEl.innerHTML =
      '<div class="up-summary-thumb">' + mediaHtml + '</div>' +
      '<div class="up-summary-copy">' +
        '<strong>' + escapeHtml(headline) + '</strong>' +
        '<span>' + escapeHtml(subline) + '</span>' +
      '</div>';
  }

  /* ── URL ?from= pre-selection ───────────────────────────── */

  function applyFromParam() {
    var params = new URLSearchParams(location.search);
    var raw = String(params.get('from') || '').trim().toLowerCase();
    var map = {
      gallery: 'gallery',
      photos: 'photos',
      photo: 'photos',
      vibe: 'vibe',
      buzz: 'buzz',
      videos: 'buzz',
      video: 'buzz',
      studio: 'buzz',
      spotlight: 'spotlight',
      memories: 'memories',
      trending: 'trending'
    };
    var matched = map[raw] || '';
    state.fromParam = matched;
    if (matched) {
      var d = destById(matched);
      if (d) {
        state.destinations = new Set([matched]);
        if (dom.backLink) {
          dom.backLink.setAttribute('href', d.page);
          var span = dom.backLink.querySelector('span');
          if (span) span.textContent = d.label;
        }
      }
    }
    if (dom.signInBtn) {
      var next = location.pathname + location.search;
      dom.signInBtn.setAttribute('href', '/login?next=' + encodeURIComponent(next));
    }
  }

  /* ── Auth state (non-blocking until publish) ────────────── */

  function getRealUser() {
    var u = (window.auth && window.auth.currentUser) || window.hshsAuthUser || null;
    if (u && !u.isAnonymous) return u;
    return null;
  }

  function authIsLoading() {
    return window.hshsAuthState === 'loading' && !getRealUser();
  }

  function userDisplayName(user) {
    if (!user) return '';
    try {
      var profile = window.hshsProfile || JSON.parse(localStorage.getItem('userProfile') || 'null');
      if (profile && profile.fullName) return profile.fullName;
    } catch (e) {}
    return user.displayName || (user.email ? user.email.split('@')[0] : 'HSHS member');
  }

  function syncAuthUI() {
    var user = getRealUser();
    if (user) {
      if (dom.account) {
        dom.account.innerHTML = '<strong>' + escapeHtml(userDisplayName(user)) + '</strong>';
        dom.account.hidden = false;
      }
      if (dom.authBanner) dom.authBanner.hidden = true;
    } else if (authIsLoading()) {
      if (dom.account) dom.account.hidden = true;
      if (dom.authBanner) dom.authBanner.hidden = true;
    } else {
      if (dom.account) dom.account.hidden = true;
      if (dom.authBanner) dom.authBanner.hidden = false;
    }
    syncSubmitState();
  }

  /* ── Events dropdown from Supabase ──────────────────────── */

  async function loadEvents() {
    if (!dom.event) return;
    var db = window.db;
    if (!db || typeof db.getEvents !== 'function') {
      for (var i = 0; i < 20; i++) {
        await new Promise(function (r) { setTimeout(r, 150); });
        if (window.db && typeof window.db.getEvents === 'function') {
          db = window.db;
          break;
        }
      }
    }
    if (!db || typeof db.getEvents !== 'function') return;
    try {
      var list = await db.getEvents(40);
      if (!Array.isArray(list) || !list.length) return;
      var currentVal = dom.event.value;
      var frag = document.createDocumentFragment();
      list.forEach(function (ev) {
        if (!ev || !ev.id) return;
        var opt = document.createElement('option');
        opt.value = String(ev.id);
        var label = String(ev.title || ev.name || 'School event').trim();
        if (ev.date) label += ' (' + String(ev.date).slice(0, 10) + ')';
        opt.textContent = label;
        frag.appendChild(opt);
      });
      dom.event.appendChild(frag);
      var desiredVal = state.pendingEventId || currentVal;
      if (desiredVal) {
        dom.event.value = desiredVal;
        if (dom.event.value === desiredVal) state.pendingEventId = '';
      }
    } catch (e) {}
  }

  /* ── Draft persistence ──────────────────────────────────── */

  function readDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function hasMeaningfulDraft(d) {
    if (!d) return false;
    return !!(
      (d.title && String(d.title).trim()) ||
      (d.caption && String(d.caption).trim()) ||
      (d.eventId && String(d.eventId).trim())
    );
  }

  function saveDraftNow() {
    try {
      var payload = {
        title: dom.title ? dom.title.value : '',
        caption: dom.caption ? dom.caption.value : '',
        category: dom.category ? dom.category.value : 'events',
        eventId: dom.event ? dom.event.value : '',
        destinations: Array.from(state.destinations),
        savedAt: Date.now()
      };
      if (!hasMeaningfulDraft(payload)) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function queueDraftSave() {
    if (state.draftTimer) clearTimeout(state.draftTimer);
    state.draftTimer = setTimeout(saveDraftNow, 300);
  }

  function clearDraft() {
    if (state.draftTimer) {
      clearTimeout(state.draftTimer);
      state.draftTimer = null;
    }
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    if (dom.draftBar) dom.draftBar.hidden = true;
  }

  function checkSavedDraft() {
    var d = readDraft();
    if (dom.draftBar) dom.draftBar.hidden = !hasMeaningfulDraft(d);
  }

  function restoreDraft() {
    var d = readDraft();
    if (!d) return;
    if (dom.title && typeof d.title === 'string') dom.title.value = d.title;
    if (dom.caption && typeof d.caption === 'string') dom.caption.value = d.caption;
    if (dom.category && typeof d.category === 'string') dom.category.value = d.category;
    if (dom.event && typeof d.eventId === 'string') {
      state.pendingEventId = d.eventId;
      dom.event.value = d.eventId;
    }
    if (Array.isArray(d.destinations) && d.destinations.length && !state.fromParam) {
      var valid = d.destinations.filter(function (id) { return !!destById(id); });
      if (valid.length) state.destinations = new Set(valid);
    }
    updateCounters();
    renderDestinations();
    if (dom.draftBar) dom.draftBar.hidden = true;
    announce('Draft restored.');
  }

  /* ── File validation (quiet, friendly messages only) ─────── */

  function classifyFile(file) {
    if (!file) return { ok: false, reason: 'That file could not be read.' };
    var mime = String(file.type || '').split(';')[0].trim().toLowerCase();
    var name = String(file.name || '');
    var isPhoto = PHOTO_MIMES.indexOf(mime) !== -1 || mime.indexOf('image/') === 0 || (!mime && PHOTO_EXT_RE.test(name));
    var isVideo = VIDEO_MIMES.indexOf(mime) !== -1 || mime.indexOf('video/') === 0 || (!mime && VIDEO_EXT_RE.test(name));

    if (!isPhoto && !isVideo) {
      return { ok: false, reason: 'Please choose a photo or video file.' };
    }
    var kind = isVideo ? 'video' : 'photo';
    var maxBytes = kind === 'video' ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;
    if (file.size > maxBytes) {
      return { ok: false, reason: 'That file is a bit too large. Try a smaller photo or shorter clip.' };
    }
    if (file.size === 0) {
      return { ok: false, reason: 'That file looks empty. Please pick another one.' };
    }
    return { ok: true, kind: kind };
  }

  function measureMedia(file, kind, previewUrl) {
    return new Promise(function (resolve) {
      if (kind === 'video') {
        var v = document.createElement('video');
        v.preload = 'metadata';
        v.muted = true;
        v.playsInline = true;
        var done = false;
        var finish = function (dims) {
          if (done) return;
          done = true;
          v.removeAttribute('src');
          try { v.load(); } catch (e) {}
          resolve(dims);
        };
        v.onloadedmetadata = function () {
          finish({
            width: v.videoWidth || 0,
            height: v.videoHeight || 0,
            duration: Number.isFinite(v.duration) ? v.duration : 0
          });
        };
        v.onerror = function () { finish({ width: 0, height: 0, duration: 0 }); };
        setTimeout(function () { finish({ width: 0, height: 0, duration: 0 }); }, 4000);
        v.src = previewUrl;
        return;
      }

      if (window.HshsStorage && typeof window.HshsStorage.mediaSize === 'function') {
        window.HshsStorage.mediaSize(file).then(function (dims) {
          resolve({ width: dims.width || 0, height: dims.height || 0, duration: 0 });
        }).catch(function () {
          resolve({ width: 0, height: 0, duration: 0 });
        });
        return;
      }

      var img = new Image();
      img.onload = function () { resolve({ width: img.naturalWidth || 0, height: img.naturalHeight || 0, duration: 0 }); };
      img.onerror = function () { resolve({ width: 0, height: 0, duration: 0 }); };
      img.src = previewUrl;
    });
  }

  async function ingestFiles(fileList) {
    if (state.publishing) return;
    var incoming = Array.prototype.slice.call(fileList || []);
    if (!incoming.length) return;

    showAlert('', '');
    dom.success.hidden = true;
    dom.form.hidden = false;

    var errors = [];
    var existingKind = currentKind();
    var added = 0;

    for (var i = 0; i < incoming.length; i++) {
      var file = incoming[i];
      var check = classifyFile(file);
      if (!check.ok) {
        errors.push(check.reason);
        continue;
      }

      var kind = check.kind;
      if (existingKind && existingKind !== kind) {
        errors.push('Keep photos and videos in separate posts.');
        continue;
      }
      if (kind === 'video' && (state.items.length >= 1 || existingKind === 'video')) {
        errors.push('You can share one video per post.');
        continue;
      }
      if (kind === 'photo' && state.items.length >= MAX_PHOTOS) {
        errors.push('You can add up to ' + MAX_PHOTOS + ' photos per post.');
        break;
      }

      existingKind = kind;
      var url = URL.createObjectURL(file);
      var id = 'item-' + (++state.idSeq) + '-' + Date.now();
      var item = {
        id: id,
        file: file,
        kind: kind,
        url: url,
        name: file.name || (kind === 'video' ? 'video.mp4' : 'photo.jpg'),
        size: file.size || 0,
        width: 0,
        height: 0,
        duration: 0,
        crop: 'original',
        filter: 'none',
        altText: '',
        coverTime: 0,
        coverBlob: null,
        coverFile: null,
        coverPreviewUrl: '',
        status: 'ready',
        error: '',
        progress: 0,
        uploaded: null,
        uploadedKey: '',
        posterUploaded: null,
        posterKey: '',
        savedDestinations: []
      };

      state.items.push(item);
      state.activeId = id;
      added++;

      (function (targetItem) {
        measureMedia(targetItem.file, targetItem.kind, targetItem.url).then(function (meta) {
          targetItem.width = meta.width;
          targetItem.height = meta.height;
          targetItem.duration = meta.duration;
          if (targetItem.kind === 'video' && targetItem.id === state.activeId) {
            configureCoverSlider(targetItem);
          }
        });
      })(item);
    }

    if (added > 0) {
      reconcileDestinationsForKind();
      renderDestinations();
      // Auto-advance from Step 1 straight to Step 2 Preview!
      if (state.step === 1) {
        goToStep(2);
      } else {
        applyStagePreview(activeItem());
        renderQueue();
        syncSubmitState();
      }
      announce(added === 1 ? 'Added 1 item.' : 'Added ' + added + ' items.');
    }

    if (errors.length) {
      showAlert(errors[0], 'error');
    }

    if (dom.fileInput) dom.fileInput.value = '';
    if (dom.nativeCamInput) dom.nativeCamInput.value = '';
  }

  /* ── Destinations UI ────────────────────────────────────── */

  function reconcileDestinationsForKind() {
    var kind = currentKind();
    if (!kind) return;
    state.destinations.forEach(function (id) {
      var d = destById(id);
      if (!d || d.kinds.indexOf(kind) === -1) state.destinations.delete(id);
    });
    if (!state.destinations.size) {
      state.destinations.add(kind === 'video' ? 'vibe' : 'gallery');
    }
  }

  function renderDestinations() {
    if (!dom.destGrid) return;
    var kind = currentKind();
    var html = '';
    DESTINATIONS.forEach(function (d) {
      var allowed = !kind || d.kinds.indexOf(kind) !== -1;
      var selected = state.destinations.has(d.id) && allowed;
      html +=
        '<button type="button" class="up-dest-btn' + (selected ? ' is-on' : '') + '"' +
        ' data-dest="' + d.id + '"' +
        ' aria-pressed="' + (selected ? 'true' : 'false') + '"' +
        (allowed ? '' : ' disabled') + '>' +
        '<strong>' + escapeHtml(d.label) + (selected ? '<i class="fas fa-check" aria-hidden="true"></i>' : '') + '</strong>' +
        '<span>' + escapeHtml(d.hint) + '</span>' +
        '</button>';
    });
    dom.destGrid.innerHTML = html;

    if (dom.destHint) {
      if (kind === 'photo') dom.destHint.textContent = 'Choose one or more photo spaces.';
      else if (kind === 'video') dom.destHint.textContent = 'Choose one or more video spaces.';
      else dom.destHint.textContent = 'Select at least one place to share.';
    }
    syncSubmitState();
  }

  /* ── Preview, editor & queue ────────────────────────────── */

  function applyStagePreview(item) {
    if (!item) return;

    dom.stage.classList.remove('is-crop-1-1', 'is-crop-4-5', 'is-crop-16-9', 'is-crop-9-16');

    if (item.kind === 'photo') {
      dom.previewVideo.hidden = true;
      dom.previewVideo.pause();
      dom.previewVideo.removeAttribute('src');

      dom.previewImg.hidden = false;
      if (dom.previewImg.getAttribute('src') !== item.url) dom.previewImg.src = item.url;
      dom.previewImg.alt = item.altText || 'Selected photo preview';
      dom.previewImg.className = 'up-filter-' + (item.filter || 'none');

      if (item.crop && item.crop !== 'original') {
        dom.stage.classList.add('is-crop-' + item.crop.replace(':', '-'));
      }

      dom.photoEditor.hidden = false;
      dom.videoEditor.hidden = true;

      dom.photoEditor.querySelectorAll('[data-crop]').forEach(function (btn) {
        var on = btn.getAttribute('data-crop') === item.crop;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      dom.photoEditor.querySelectorAll('[data-filter]').forEach(function (btn) {
        var on = btn.getAttribute('data-filter') === item.filter;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        var thumbImg = btn.querySelector('img');
        if (thumbImg && thumbImg.getAttribute('src') !== item.url) {
          thumbImg.setAttribute('src', item.url);
        }
      });
    } else {
      dom.previewImg.hidden = true;
      dom.previewImg.removeAttribute('src');

      dom.previewVideo.hidden = false;
      if (dom.previewVideo.getAttribute('src') !== item.url) dom.previewVideo.src = item.url;

      dom.photoEditor.hidden = true;
      dom.videoEditor.hidden = false;

      configureCoverSlider(item);
      if (item.coverPreviewUrl) {
        dom.coverThumb.src = item.coverPreviewUrl;
        dom.coverThumb.hidden = false;
        dom.coverPlaceholder.hidden = true;
      } else {
        dom.coverThumb.hidden = true;
        dom.coverThumb.removeAttribute('src');
        dom.coverPlaceholder.hidden = false;
      }
    }

    if (dom.altText) {
      dom.altText.value = item.altText || '';
      updateAltCounter();
    }
  }

  function configureCoverSlider(item) {
    if (!dom.coverSlider || !item) return;
    var dur = Number(item.duration) || 0;
    dom.coverSlider.max = dur > 0 ? dur.toFixed(1) : '1';
    dom.coverSlider.step = '0.1';
    var clamped = Math.min(Number(item.coverTime) || 0, Math.max(0, dur));
    dom.coverSlider.value = clamped.toFixed(1);
    if (dom.coverTime) dom.coverTime.textContent = clamped.toFixed(1) + 's';
  }

  function statusLabel(item) {
    if (item.status === 'published') return 'Posted';
    if (item.status === 'uploading') return Math.round(item.progress || 0) + '%';
    if (item.status === 'failed') return 'Retry';
    return item.kind === 'video' ? 'Video' : 'Ready';
  }

  function renderQueue() {
    if (!dom.queue) return;
    var total = state.items.length;
    if (dom.queueTitle) {
      dom.queueTitle.textContent = total === 1 ? '1 item' : total + ' items';
    }
    if (dom.addMoreBtn) dom.addMoreBtn.hidden = currentKind() === 'video' || total >= MAX_PHOTOS || state.publishing;
    if (dom.queueCameraBtn) dom.queueCameraBtn.hidden = currentKind() === 'video' || total >= MAX_PHOTOS || state.publishing;
    if (dom.clearAllBtn) dom.clearAllBtn.hidden = total === 0 || state.publishing;

    var active = activeItem();
    var html = '';
    state.items.forEach(function (item, idx) {
      var isAct = active && item.id === active.id;
      var cls = 'up-q-item' + (isAct ? ' is-active' : '') + (item.status ? ' is-' + item.status : '');
      var mediaHtml = item.kind === 'video'
        ? '<video src="' + item.url + '" muted playsinline preload="metadata"></video>'
        : '<img src="' + item.url + '" alt="" class="up-filter-' + (item.filter || 'none') + '">';

      html +=
        '<div class="' + cls + '" role="listitem" data-q-id="' + item.id + '">' +
          '<button type="button" class="up-q-thumb" data-q-select="' + item.id + '" aria-label="Select item ' + (idx + 1) + ' of ' + total + '"' + (isAct ? ' aria-current="true"' : '') + '>' +
            mediaHtml +
          '</button>' +
          '<span class="up-q-status">' + escapeHtml(statusLabel(item)) + '</span>';

      if (total > 1) {
        html +=
          '<div class="up-q-order">' +
            '<button type="button" data-q-move="left" data-q-id="' + item.id + '" aria-label="Move earlier"' + (idx === 0 || state.publishing ? ' disabled' : '') + '><i class="fas fa-chevron-left" aria-hidden="true"></i></button>' +
            '<button type="button" data-q-move="right" data-q-id="' + item.id + '" aria-label="Move later"' + (idx === total - 1 || state.publishing ? ' disabled' : '') + '><i class="fas fa-chevron-right" aria-hidden="true"></i></button>' +
          '</div>';
      }

      html += '</div>';
    });

    dom.queue.innerHTML = html;
  }

  function updateCounters() {
    if (dom.title && dom.titleCount) dom.titleCount.textContent = dom.title.value.length + '/120';
    if (dom.caption && dom.captionCount) dom.captionCount.textContent = dom.caption.value.length + '/2000';
    updateAltCounter();
  }

  function updateAltCounter() {
    if (dom.altText && dom.altCount) dom.altCount.textContent = dom.altText.value.length + '/150';
  }

  function syncSubmitState() {
    var count = state.items.length;
    var hasFailed = state.items.some(function (it) { return it.status === 'failed'; });
    var hasPending = state.items.some(function (it) { return it.status !== 'published'; });
    var disabled = state.publishing || count === 0 || !hasPending || state.destinations.size === 0;

    var label = 'Publish';
    if (state.publishing) label = 'Publishing…';
    else if (hasFailed) label = 'Retry failed';
    else if (count > 1) label = 'Publish ' + count + ' photos';

    if (dom.publishBtn) dom.publishBtn.disabled = disabled;
    if (dom.publishLabel) dom.publishLabel.textContent = label;
    if (dom.step4BackBtn) dom.step4BackBtn.disabled = state.publishing;
  }

  /* ── Photo crop/filter baking ───────────────────────────── */

  function bakePhotoIfEdited(item) {
    if (!item || item.kind !== 'photo') return Promise.resolve(item.file);
    var crop = item.crop || 'original';
    var filter = item.filter || 'none';
    if (crop === 'original' && filter === 'none') return Promise.resolve(item.file);

    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var sw = img.naturalWidth || img.width;
        var sh = img.naturalHeight || img.height;
        var sx = 0, sy = 0, cw = sw, ch = sh;
        var targetRatio = CROP_RATIO[crop] || 0;
        if (targetRatio > 0 && sw > 0 && sh > 0) {
          var srcRatio = sw / sh;
          if (srcRatio > targetRatio) {
            cw = Math.round(sh * targetRatio);
            sx = Math.round((sw - cw) / 2);
          } else {
            ch = Math.round(sw / targetRatio);
            sy = Math.round((sh - ch) / 2);
          }
        }
        var maxEdge = 2048;
        var scale = Math.min(1, maxEdge / Math.max(cw, ch, 1));
        var dw = Math.max(1, Math.round(cw * scale));
        var dh = Math.max(1, Math.round(ch * scale));
        var canvas = document.createElement('canvas');
        canvas.width = dw;
        canvas.height = dh;
        var ctx = canvas.getContext('2d');
        if (!ctx) return resolve(item.file);
        ctx.filter = FILTER_CSS[filter] || 'none';
        ctx.drawImage(img, sx, sy, cw, ch, 0, 0, dw, dh);
        var outMime = item.file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        var ext = outMime === 'image/webp' ? 'webp' : 'jpg';
        canvas.toBlob(function (blob) {
          if (!blob) return resolve(item.file);
          var baseName = (item.name || 'photo').replace(/\.[^.]+$/, '');
          resolve(new File([blob], baseName + '.' + ext, { type: outMime }));
        }, outMime, 0.9);
      };
      img.onerror = function () { resolve(item.file); };
      img.src = item.url;
    });
  }

  /* ── Video cover frame capture ──────────────────────────── */

  function captureVideoFrame(videoSrc, timeSec, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) {
        return reject(Object.assign(new Error('Upload cancelled'), { name: 'AbortError' }));
      }
      var v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      var settled = false;
      function cleanup() {
        v.removeAttribute('src');
        try { v.load(); } catch (e) {}
      }
      function finishErr(err) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
      function drawNow() {
        if (settled) return;
        var vw = v.videoWidth || 640;
        var vh = v.videoHeight || 360;
        var maxEdge = 1280;
        var scale = Math.min(1, maxEdge / Math.max(vw, vh));
        var cw = Math.max(1, Math.round(vw * scale));
        var ch = Math.max(1, Math.round(vh * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        var ctx = canvas.getContext('2d');
        if (!ctx) return finishErr(new Error('Could not capture cover frame.'));
        ctx.drawImage(v, 0, 0, cw, ch);
        canvas.toBlob(function (blob) {
          if (settled) return;
          settled = true;
          var dur = Number.isFinite(v.duration) ? v.duration : 0;
          cleanup();
          if (!blob) return reject(new Error('Could not create cover image.'));
          resolve({ blob: blob, file: new File([blob], 'cover.jpg', { type: 'image/jpeg' }), width: vw, height: vh, duration: dur });
        }, 'image/jpeg', 0.86);
      }
      if (signal) {
        signal.addEventListener('abort', function () {
          finishErr(Object.assign(new Error('Upload cancelled'), { name: 'AbortError' }));
        }, { once: true });
      }
      v.onloadedmetadata = function () {
        var dur = Number.isFinite(v.duration) ? v.duration : 0;
        var target = Math.max(0, Math.min(Number(timeSec) || 0, Math.max(0, dur - 0.05)));
        if (dur > 0 && target === 0) target = Math.min(0.1, dur / 2);
        try { v.currentTime = target; } catch (e) { drawNow(); }
      };
      v.onseeked = drawNow;
      v.onerror = function () { finishErr(new Error('Could not read video frame.')); };
      setTimeout(function () {
        if (!settled) {
          if (v.readyState >= 2) drawNow();
          else finishErr(new Error('Could not read video frame.'));
        }
      }, 6000);
      v.src = videoSrc;
    });
  }

  async function handleCaptureCoverClick() {
    var item = activeItem();
    if (!item || item.kind !== 'video') return;
    var t = Number(dom.previewVideo.currentTime || dom.coverSlider.value || 0);
    item.coverTime = t;
    item.posterUploaded = null;
    item.posterKey = '';
    try {
      var frame = await captureVideoFrame(item.url, t);
      revokeUrl(item.coverPreviewUrl);
      item.coverBlob = frame.blob;
      item.coverFile = frame.file;
      item.coverPreviewUrl = URL.createObjectURL(frame.blob);
      if (frame.duration) item.duration = frame.duration;
      if (frame.width && frame.height) { item.width = frame.width; item.height = frame.height; }
      dom.coverThumb.src = item.coverPreviewUrl;
      dom.coverThumb.hidden = false;
      dom.coverPlaceholder.hidden = true;
      if (dom.coverTime) dom.coverTime.textContent = t.toFixed(1) + 's';
      if (dom.coverSlider) dom.coverSlider.value = t.toFixed(1);
      announce('Cover frame updated.');
    } catch (err) {
      showAlert(err && err.message || 'Could not capture cover frame.', 'error');
    }
  }

  /* ── Progress UI + discrete screen-reader milestones ────── */

  function setProgress(pct, title, detail, showCancel) {
    var clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (dom.progressCard) dom.progressCard.hidden = false;
    if (dom.progressBar) dom.progressBar.setAttribute('aria-valuenow', String(clamped));
    if (dom.progressFill) dom.progressFill.style.width = clamped + '%';
    if (dom.progressPct) dom.progressPct.textContent = clamped + '%';
    if (title && dom.progressTitle) dom.progressTitle.textContent = title;
    if (detail && dom.progressDetail) dom.progressDetail.textContent = detail;
    if (dom.cancelBtn) dom.cancelBtn.hidden = showCancel === false;

    var milestones = [0, 25, 50, 75, 100];
    for (var i = milestones.length - 1; i >= 0; i--) {
      if (clamped >= milestones[i] && milestones[i] > state.lastMilestone) {
        state.lastMilestone = milestones[i];
        announce((title || 'Uploading') + ' ' + milestones[i] + ' percent.');
        break;
      }
    }
  }

  function hideProgress() {
    if (dom.progressCard) dom.progressCard.hidden = true;
    state.lastMilestone = -1;
  }

  /* ── Real Publishing Pipeline ───────────────────────────── */

  async function publishAll(e) {
    e.preventDefault();
    if (state.publishing) return;
    if (state.step < 4) {
      goToStep(state.items.length ? state.step + 1 : 1);
      return;
    }

    showAlert('', '');

    if (!state.items.length) {
      goToStep(1);
      showAlert('Choose at least one photo or video first.', 'error');
      return;
    }

    var dests = Array.from(state.destinations);
    if (!dests.length) {
      showAlert('Choose at least one place to post.', 'error');
      return;
    }

    if (!getRealUser()) {
      showAlert('Sign in with your HSHS account to publish. Your edits and caption are saved here.', 'error');
      if (dom.authBanner) {
        dom.authBanner.hidden = false;
        dom.authBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (!window.HshsStorage || typeof window.HshsStorage.upload !== 'function') {
      showAlert('Upload service is still getting ready. Please try again in a moment.', 'error');
      return;
    }
    if (!window.db) {
      showAlert('Publishing service is still getting ready. Please try again in a moment.', 'error');
      return;
    }

    var pending = state.items.filter(function (it) { return it.status !== 'published'; });
    if (!pending.length) return;

    var userTitle = dom.title ? dom.title.value.trim() : '';
    var caption = dom.caption ? dom.caption.value.trim() : '';
    var category = dom.category ? dom.category.value : 'events';
    var eventId = dom.event ? dom.event.value : '';

    state.publishing = true;
    state.lastMilestone = -1;
    var ac = new AbortController();
    state.abortController = ac;
    syncSubmitState();

    var completedCount = 0;
    var totalToDo = pending.length;
    var failedMessages = [];

    try {
      for (var i = 0; i < pending.length; i++) {
        if (ac.signal.aborted) throw Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });
        var item = pending[i];
        item.status = 'uploading';
        item.error = '';

        var itemLabel = totalToDo > 1 ? ('Sharing ' + (i + 1) + ' of ' + totalToDo) : 'Sharing your post';
        var baseShare = (i / totalToDo) * 100;
        var itemShare = 100 / totalToDo;

        try {
          var editSig = item.kind === 'photo' ? (item.crop + '|' + item.filter) : 'video';
          var up = (item.uploaded && item.uploadedKey === editSig) ? item.uploaded : null;

          if (!up || !up.url) {
            setProgress(baseShare + itemShare * 0.05, itemLabel, 'Preparing…', true);
            var fileToUpload = item.kind === 'photo' ? await bakePhotoIfEdited(item) : item.file;
            up = await window.HshsStorage.upload(fileToUpload, {
              kind: item.kind,
              signal: ac.signal,
              onProgress: function (info) {
                var p = Number(info && info.percent) || 0;
                item.progress = p;
                var detail = 'Uploading…';
                if (info && info.stage === 'signing') detail = 'Connecting…';
                else if (info && info.stage === 'sizes') detail = 'Polishing quality…';
                setProgress(baseShare + itemShare * (p / 100) * 0.85, itemLabel, detail, true);
              }
            });
            if (!up || !up.url || !/^https?:\/\//i.test(up.url)) {
              throw new Error('Could not finish uploading media.');
            }
            item.uploaded = up;
            item.uploadedKey = editSig;
          }

          if (ac.signal.aborted) throw Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });

          var posterUrl = '';
          var posterKey = '';
          var durationStr = '';
          if (item.kind === 'video') {
            var pSig = String(item.coverTime || 0);
            var poster = (item.posterUploaded && item.posterKey === pSig) ? item.posterUploaded : null;
            if (!poster) {
              setProgress(baseShare + itemShare * 0.86, itemLabel, 'Saving cover frame…', true);
              var posterFile = item.coverFile || null;
              if (!posterFile) {
                var captured = await captureVideoFrame(item.url, item.coverTime || 0, ac.signal);
                posterFile = captured.file;
                item.duration = captured.duration || item.duration || 0;
                if (captured.width && captured.height) { item.width = captured.width; item.height = captured.height; }
              }
              poster = await window.HshsStorage.uploadPoster(posterFile, {
                signal: ac.signal,
                onProgress: function (info) {
                  var pp = Number(info && info.percent) || 0;
                  setProgress(baseShare + itemShare * (0.86 + (pp / 100) * 0.08), itemLabel, 'Saving cover frame…', true);
                }
              });
              item.posterUploaded = poster;
              item.posterKey = pSig;
            }
            posterUrl = poster.url;
            posterKey = poster.key;
            durationStr = String(Math.round((Number(item.duration) || 0) * 10) / 10);
          }

          setProgress(baseShare + itemShare * 0.95, itemLabel, 'Posting…', false);

          var coverUrl = item.kind === 'video' ? posterUrl : up.url;
          var itemTitle = userTitle
            ? (totalToDo > 1 ? userTitle + ' (' + (state.items.indexOf(item) + 1) + ')' : userTitle)
            : (titleFromCaption(caption) || friendlyTitleFromFile(item.name, item.kind));

          var payload = {
            type: item.kind === 'video' ? 'video' : 'photo',
            title: itemTitle.slice(0, 200),
            description: caption,
            category: category,
            image: coverUrl,
            imageUrl: coverUrl,
            thumbnailUrl: coverUrl,
            videoUrl: item.kind === 'video' ? up.url : '',
            mediaKey: up.key || '',
            mediaProvider: up.provider || 'cloudflare-r2',
            processedKey: item.kind === 'photo' ? (up.processedKey || '') : '',
            width: Number.isInteger(up.width) && up.width > 0 ? up.width : (Number.isInteger(item.width) && item.width > 0 ? item.width : null),
            height: Number.isInteger(up.height) && up.height > 0 ? up.height : (Number.isInteger(item.height) && item.height > 0 ? item.height : null),
            posterKey: posterKey,
            duration: durationStr,
            altText: (item.altText || '').slice(0, 150),
            eventId: eventId || '',
            destinations: dests.slice(),
            filter: item.kind === 'photo' ? (item.filter || 'none') : 'none'
          };

          item.savedDestinations = item.savedDestinations || [];
          var feedBoards = dests.filter(function (d) { return FEED_BOARD_IDS.indexOf(d) !== -1; });

          if (feedBoards.length && item.savedDestinations.indexOf('posts') === -1 && typeof window.db.createPost === 'function') {
            var resPost = await window.db.createPost(Object.assign({}, payload, { destinations: feedBoards }));
            if (resPost) item.savedDestinations.push('posts');
          }
          if (dests.indexOf('photos') !== -1 && item.kind === 'photo' && item.savedDestinations.indexOf('photos') === -1 && typeof window.db.createPhoto === 'function') {
            var resPhoto = await window.db.createPhoto(payload);
            if (resPhoto) item.savedDestinations.push('photos');
          }
          if ((dests.indexOf('vibe') !== -1 || dests.indexOf('buzz') !== -1) && item.kind === 'video' && item.savedDestinations.indexOf('videos') === -1 && typeof window.db.createVideo === 'function') {
            var resVideo = await window.db.createVideo(payload);
            if (resVideo) item.savedDestinations.push('videos');
          }

          var expected = [];
          if (feedBoards.length) expected.push('posts');
          if (dests.indexOf('photos') !== -1 && item.kind === 'photo') expected.push('photos');
          if ((dests.indexOf('vibe') !== -1 || dests.indexOf('buzz') !== -1) && item.kind === 'video') expected.push('videos');

          if (!expected.every(function (k) { return item.savedDestinations.indexOf(k) !== -1; })) {
            throw new Error('Could not finish saving every selected space.');
          }

          item.status = 'published';
          item.progress = 100;
          completedCount++;
        } catch (itemErr) {
          if (itemErr && itemErr.name === 'AbortError') throw itemErr;
          item.status = 'failed';
          item.error = (itemErr && itemErr.message) || 'Upload failed.';
          failedMessages.push(item.error);
        }
      }

      if (failedMessages.length) {
        hideProgress();
        showAlert('Could not finish posting: ' + failedMessages[0] + ' Tap "Retry failed" to pick up where it stopped.', 'error');
        return;
      }

      setProgress(100, 'Published', 'Live on HSHS World', false);
      clearDraft();
      document.dispatchEvent(new CustomEvent('hshs:content-created', { detail: { count: completedCount, destinations: dests } }));

      var primaryDest = destById(dests[0]) || DESTINATIONS[0];
      if (dom.viewPostLink) {
        dom.viewPostLink.href = primaryDest.page;
        dom.viewPostLink.textContent = 'View in ' + primaryDest.label;
      }
      if (dom.successTitle) {
        dom.successTitle.textContent = completedCount === 1 ? 'Published to HSHS World' : completedCount + ' photos published';
      }
      if (dom.successCopy) {
        var names = dests.map(function (id) {
          var d = destById(id);
          return d ? d.label : id;
        }).join(', ');
        dom.successCopy.textContent = 'Shared to ' + names + '. Ready for the school community.';
      }

      revokeAllItems();
      state.items = [];
      state.activeId = null;

      hideProgress();
      dom.form.hidden = true;
      if (dom.stepper) dom.stepper.hidden = true;
      dom.success.hidden = false;
      announce('Published to HSHS World.');
    } catch (err) {
      hideProgress();
      if (err && err.name === 'AbortError') {
        state.items.forEach(function (it) {
          if (it.status === 'uploading') { it.status = 'ready'; it.progress = 0; }
        });
        showAlert('Cancelled. Your media and caption are still here.', 'error');
        announce('Upload cancelled.');
      } else {
        showAlert((err && err.message) || 'Could not post right now. Please try again.', 'error');
      }
    } finally {
      state.publishing = false;
      state.abortController = null;
      syncSubmitState();
    }
  }

  /* ── Item management ────────────────────────────────────── */

  function revokeItem(item) {
    if (!item) return;
    revokeUrl(item.url);
    revokeUrl(item.coverPreviewUrl);
  }

  function revokeAllItems() {
    state.items.forEach(revokeItem);
  }

  function removeItemById(id) {
    if (state.publishing) return;
    var idx = state.items.findIndex(function (it) { return it.id === id; });
    if (idx === -1) return;
    var removed = state.items.splice(idx, 1)[0];
    revokeItem(removed);
    if (!state.items.length) {
      state.activeId = null;
      goToStep(1);
      return;
    }
    if (state.activeId === id) {
      state.activeId = state.items[Math.min(idx, state.items.length - 1)].id;
    }
    applyStagePreview(activeItem());
    renderQueue();
    syncSubmitState();
    announce('Item removed.');
  }

  function clearAllItems() {
    if (state.publishing) return;
    revokeAllItems();
    state.items = [];
    state.activeId = null;
    showAlert('', '');
    hideProgress();
    goToStep(1);
  }

  function moveItem(id, dir) {
    if (state.publishing) return;
    var idx = state.items.findIndex(function (it) { return it.id === id; });
    if (idx === -1) return;
    var target = dir === 'left' ? idx - 1 : idx + 1;
    if (target < 0 || target >= state.items.length) return;
    var moved = state.items.splice(idx, 1)[0];
    state.items.splice(target, 0, moved);
    renderQueue();
    announce('Moved item to position ' + (target + 1) + ' of ' + state.items.length + '.');
    var btn = dom.queue.querySelector('[data-q-id="' + id + '"][data-q-move="' + dir + '"]:not(:disabled)')
      || dom.queue.querySelector('[data-q-select="' + id + '"]');
    if (btn) btn.focus();
  }

  function resetForAnotherUpload() {
    clearAllItems();
    if (dom.title) dom.title.value = '';
    if (dom.caption) dom.caption.value = '';
    if (dom.altText) dom.altText.value = '';
    if (dom.event) dom.event.value = '';
    state.pendingEventId = '';
    updateCounters();
    dom.success.hidden = true;
    dom.form.hidden = false;
    goToStep(1);
  }

  /* ── Bulletproof Live Camera Modal ──────────────────────── */

  function setCamNote(text) {
    if (!dom.camNote) return;
    if (!text) {
      dom.camNote.hidden = true;
      dom.camNote.textContent = '';
      return;
    }
    dom.camNote.textContent = text;
    dom.camNote.hidden = false;
  }

  function stopCameraStream() {
    state.camReady = false;
    if (state.camTimerId) {
      clearInterval(state.camTimerId);
      state.camTimerId = null;
    }
    if (state.camRecorder && state.camRecorder.state !== 'inactive') {
      try { state.camRecorder.stop(); } catch (e) {}
    }
    state.camRecording = false;
    state.camRecorder = null;
    if (dom.camShutterBtn) {
      dom.camShutterBtn.disabled = true;
      dom.camShutterBtn.classList.remove('is-recording');
      dom.camShutterBtn.setAttribute('aria-label', state.camMode === 'video' ? 'Start recording' : 'Take photo');
    }
    if (dom.camTimer) dom.camTimer.hidden = true;
    setCamNote('');
    if (state.camStream) {
      try {
        state.camStream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e) {}
      state.camStream = null;
    }
    if (dom.camVideo) {
      try { dom.camVideo.pause(); } catch (e) {}
      dom.camVideo.srcObject = null;
    }
  }

  function showCameraError(title, copy) {
    if (dom.camLoading) dom.camLoading.hidden = true;
    if (dom.camError) dom.camError.hidden = false;
    if (dom.camErrorTitle) dom.camErrorTitle.textContent = title;
    if (dom.camErrorCopy) dom.camErrorCopy.textContent = copy;
    if (dom.camShutterBtn) dom.camShutterBtn.disabled = true;
  }

  function openNativeCamera() {
    if (!dom.nativeCamInput) return;
    if (state.camMode === 'video') {
      dom.nativeCamInput.setAttribute('accept', 'video/*');
      dom.nativeCamInput.setAttribute('capture', state.camFacing === 'user' ? 'user' : 'environment');
    } else {
      dom.nativeCamInput.setAttribute('accept', 'image/*');
      dom.nativeCamInput.setAttribute('capture', state.camFacing === 'user' ? 'user' : 'environment');
    }
    dom.nativeCamInput.click();
  }

  async function requestStreamWithFallback(facing, wantAudio) {
    var attempts = [
      { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: wantAudio, micFallback: false },
      { video: { facingMode: { ideal: facing } }, audio: wantAudio, micFallback: false }
    ];
    if (wantAudio) {
      attempts.push({ video: { facingMode: { ideal: facing } }, audio: false, micFallback: true });
    }
    attempts.push({ video: true, audio: false, micFallback: wantAudio });

    var lastErr = null;
    for (var i = 0; i < attempts.length; i++) {
      var a = attempts[i];
      try {
        var stream = await navigator.mediaDevices.getUserMedia({ video: a.video, audio: a.audio });
        return { stream: stream, micFallback: !!a.micFallback };
      } catch (err) {
        lastErr = err;
        // If user outright denied camera permission on the first try, no need to spam prompts
        var name = err && err.name || '';
        if (!wantAudio && (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError')) {
          break;
        }
      }
    }
    throw lastErr || new Error('Camera unavailable');
  }

  async function startCameraStream() {
    var token = ++state.camOpenToken;
    stopCameraStream();
    if (dom.camError) dom.camError.hidden = true;
    if (dom.camLoading) dom.camLoading.hidden = false;

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      showCameraError('Live camera not available', 'Open your device camera directly or choose from your library.');
      return;
    }

    try {
      var result = await requestStreamWithFallback(state.camFacing, state.camMode === 'video');
      if (token !== state.camOpenToken || dom.camOverlay.hidden) {
        result.stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }

      state.camStream = result.stream;
      var v = dom.camVideo;
      v.muted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      v.setAttribute('autoplay', '');
      v.classList.toggle('is-mirrored', state.camFacing === 'user');
      v.srcObject = result.stream;

      await new Promise(function (resolve) {
        if (v.readyState >= 2 && v.videoWidth > 0) return resolve();
        var done = false;
        function finish() {
          if (done) return;
          done = true;
          v.removeEventListener('loadedmetadata', finish);
          v.removeEventListener('playing', finish);
          resolve();
        }
        v.addEventListener('loadedmetadata', finish);
        v.addEventListener('playing', finish);
        setTimeout(finish, 1800);
      });

      await v.play().catch(function () {});
      if (token !== state.camOpenToken || dom.camOverlay.hidden) return;

      if (dom.camLoading) dom.camLoading.hidden = true;
      state.camReady = true;
      if (dom.camShutterBtn) dom.camShutterBtn.disabled = false;
      if (result.micFallback && state.camMode === 'video') {
        setCamNote('Recording without sound');
      }
    } catch (err) {
      if (token !== state.camOpenToken) return;
      var name = err && err.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        showCameraError('Camera access blocked', 'Allow camera access in your browser, or tap below to use your device camera.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        showCameraError('No camera found', 'We could not detect a live camera. You can still pick a photo or video from your device.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        showCameraError('Camera is busy', 'Another app is using your camera right now. Close it and try again.');
      } else {
        showCameraError('Live camera unavailable', 'Open your device camera directly or choose a file from your library.');
      }
    }
  }

  function openCamera() {
    if (state.publishing) return;
    if (currentKind() === 'video') {
      showAlert('Remove the current video before capturing another item.', 'error');
      return;
    }
    if (currentKind() === 'photo' && state.items.length >= MAX_PHOTOS) {
      showAlert('You have already added ' + MAX_PHOTOS + ' photos.', 'error');
      return;
    }
    if (currentKind() === 'photo') state.camMode = 'photo';
    updateCameraModeButtons();
    dom.camOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
    startCameraStream();
  }

  function closeCamera() {
    state.camOpenToken++;
    stopCameraStream();
    dom.camOverlay.hidden = true;
    document.body.style.overflow = '';
  }

  function updateCameraModeButtons() {
    dom.camOverlay.querySelectorAll('[data-cam-mode]').forEach(function (btn) {
      var on = btn.getAttribute('data-cam-mode') === state.camMode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.camShutterBtn) {
      dom.camShutterBtn.setAttribute('aria-label', state.camMode === 'video' ? 'Start recording' : 'Take photo');
    }
  }

  function triggerShutterFlash() {
    if (!dom.camFlash) return;
    dom.camFlash.classList.add('is-on');
    setTimeout(function () {
      if (dom.camFlash) dom.camFlash.classList.remove('is-on');
    }, 130);
  }

  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    var candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    for (var i = 0; i < candidates.length; i++) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
    }
    return '';
  }

  function handleCameraShutter() {
    if (!state.camStream || !state.camReady) return;

    if (state.camMode === 'photo') {
      var v = dom.camVideo;
      var w = v.videoWidth || 1280;
      var h = v.videoHeight || 720;
      if (!w || !h) return;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (state.camFacing === 'user') {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, 0, 0, w, h);
      triggerShutterFlash();
      if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) {}
      canvas.toBlob(function (blob) {
        if (!blob) return;
        var file = new File([blob], 'photo-' + Date.now() + '.jpg', { type: 'image/jpeg' });
        closeCamera();
        ingestFiles([file]);
      }, 'image/jpeg', 0.92);
      return;
    }

    if (state.camRecording && state.camRecorder) {
      try { state.camRecorder.stop(); } catch (e) {}
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      showCameraError('Recording not supported', 'Open your device camera directly or choose a video from your library.');
      return;
    }

    state.camChunks = [];
    var mime = pickRecorderMime();
    var rec;
    try {
      rec = mime ? new MediaRecorder(state.camStream, { mimeType: mime }) : new MediaRecorder(state.camStream);
    } catch (e) {
      showCameraError('Recording unavailable', 'Try your device camera or choose a video from your library.');
      return;
    }

    state.camRecorder = rec;
    state.camRecording = true;
    state.camElapsed = 0;
    dom.camShutterBtn.classList.add('is-recording');
    dom.camShutterBtn.setAttribute('aria-label', 'Stop recording');
    dom.camTimer.textContent = '00:00';
    dom.camTimer.hidden = false;

    state.camTimerId = setInterval(function () {
      state.camElapsed++;
      dom.camTimer.textContent = formatClock(state.camElapsed);
      if (state.camElapsed >= MAX_RECORD_SECONDS && rec.state !== 'inactive') {
        try { rec.stop(); } catch (e) {}
      }
    }, 1000);

    rec.ondataavailable = function (ev) {
      if (ev.data && ev.data.size > 0) state.camChunks.push(ev.data);
    };
    rec.onstop = function () {
      var chunks = state.camChunks.slice();
      state.camChunks = [];
      var outMime = (rec.mimeType || mime || 'video/webm').split(';')[0];
      var ext = outMime.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
      closeCamera();
      if (chunks.length) {
        var blob = new Blob(chunks, { type: outMime });
        var file = new File([blob], 'video-' + Date.now() + '.' + ext, { type: outMime });
        ingestFiles([file]);
      }
    };
    rec.start();
  }

  /* ── Event wiring ───────────────────────────────────────── */

  function bindEvents() {
    // Stepper jumps
    if (dom.stepper) {
      dom.stepper.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-goto-step]');
        if (!btn || btn.disabled) return;
        goToStep(Number(btn.getAttribute('data-goto-step')));
      });
    }

    // Back buttons inside step panels
    document.addEventListener('click', function (e) {
      var back = e.target.closest('[data-step-back]');
      if (!back || state.publishing) return;
      goToStep(Number(back.getAttribute('data-step-back')));
    });

    if (dom.toCaptionBtn) dom.toCaptionBtn.addEventListener('click', function () { goToStep(3); });
    if (dom.toPostBtn) dom.toPostBtn.addEventListener('click', function () { goToStep(4); });

    // Step 1 Dropzone & inputs
    dom.dropzone.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      dom.fileInput.click();
    });
    dom.dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.fileInput.click();
      }
    });

    dom.browseBtn.addEventListener('click', function () { dom.fileInput.click(); });
    dom.addMoreBtn.addEventListener('click', function () { dom.fileInput.click(); });
    dom.cameraBtn.addEventListener('click', openCamera);
    dom.queueCameraBtn.addEventListener('click', openCamera);
    dom.clearAllBtn.addEventListener('click', clearAllItems);
    dom.removeActiveBtn.addEventListener('click', function () {
      var item = activeItem();
      if (item) removeItemById(item.id);
    });

    dom.fileInput.addEventListener('change', function () {
      if (this.files && this.files.length) ingestFiles(this.files);
    });
    if (dom.nativeCamInput) {
      dom.nativeCamInput.addEventListener('change', function () {
        if (this.files && this.files.length) {
          closeCamera();
          ingestFiles(this.files);
        }
      });
    }

    // Drag & drop across dropzone and preview stage
    [dom.dropzone, dom.stage].forEach(function (zone) {
      if (!zone) return;
      zone.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (zone === dom.dropzone) zone.classList.add('is-dragover');
      });
      zone.addEventListener('dragleave', function () {
        if (zone === dom.dropzone) zone.classList.remove('is-dragover');
      });
      zone.addEventListener('drop', function (e) {
        e.preventDefault();
        if (zone === dom.dropzone) zone.classList.remove('is-dragover');
        var dt = e.dataTransfer;
        if (dt && dt.files && dt.files.length) ingestFiles(dt.files);
      });
    });

    // Step 2 Photo crop & tone
    dom.photoEditor.addEventListener('click', function (e) {
      var item = activeItem();
      if (!item || item.kind !== 'photo' || state.publishing) return;
      var cropBtn = e.target.closest('[data-crop]');
      if (cropBtn) {
        item.crop = cropBtn.getAttribute('data-crop') || 'original';
        applyStagePreview(item);
        return;
      }
      var filterBtn = e.target.closest('[data-filter]');
      if (filterBtn) {
        item.filter = filterBtn.getAttribute('data-filter') || 'none';
        applyStagePreview(item);
        renderQueue();
      }
    });

    // Step 2 Video cover
    dom.coverSlider.addEventListener('input', function () {
      var item = activeItem();
      if (!item || item.kind !== 'video') return;
      var t = Number(this.value) || 0;
      item.coverTime = t;
      if (dom.coverTime) dom.coverTime.textContent = t.toFixed(1) + 's';
      try { dom.previewVideo.currentTime = t; } catch (e) {}
    });
    dom.captureCoverBtn.addEventListener('click', handleCaptureCoverClick);

    // Queue select & reorder
    dom.queue.addEventListener('click', function (e) {
      var sel = e.target.closest('[data-q-select]');
      if (sel) {
        state.activeId = sel.getAttribute('data-q-select');
        applyStagePreview(activeItem());
        renderQueue();
        return;
      }
      var move = e.target.closest('[data-q-move]');
      if (move) moveItem(move.getAttribute('data-q-id'), move.getAttribute('data-q-move'));
    });

    // Step 4 Destination toggles
    dom.destGrid.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-dest]');
      if (!btn || btn.disabled || state.publishing) return;
      var id = btn.getAttribute('data-dest');
      if (state.destinations.has(id)) {
        if (state.destinations.size > 1) state.destinations.delete(id);
      } else {
        state.destinations.add(id);
      }
      renderDestinations();
      queueDraftSave();
    });

    // Fields & draft auto-save
    dom.title.addEventListener('input', function () { updateCounters(); queueDraftSave(); });
    dom.caption.addEventListener('input', function () { updateCounters(); queueDraftSave(); });
    dom.category.addEventListener('change', queueDraftSave);
    dom.event.addEventListener('change', queueDraftSave);
    dom.altText.addEventListener('input', function () {
      var item = activeItem();
      if (item) item.altText = this.value;
      updateAltCounter();
    });

    dom.restoreDraft.addEventListener('click', restoreDraft);
    dom.discardDraft.addEventListener('click', clearDraft);

    dom.form.addEventListener('submit', publishAll);
    dom.cancelBtn.addEventListener('click', function () {
      if (state.abortController) state.abortController.abort();
    });
    dom.uploadAnotherBtn.addEventListener('click', resetForAnotherUpload);

    // Camera modal controls
    dom.camCloseBtn.addEventListener('click', closeCamera);
    dom.camFlipBtn.addEventListener('click', function () {
      if (state.camRecording) return;
      state.camFacing = state.camFacing === 'environment' ? 'user' : 'environment';
      startCameraStream();
    });
    if (dom.camNativeBtn) dom.camNativeBtn.addEventListener('click', openNativeCamera);
    if (dom.camDeviceBtn) dom.camDeviceBtn.addEventListener('click', openNativeCamera);
    if (dom.camRetryBtn) dom.camRetryBtn.addEventListener('click', startCameraStream);
    dom.camFallbackBtn.addEventListener('click', function () {
      closeCamera();
      dom.fileInput.click();
    });
    dom.camPickBtn.addEventListener('click', function () {
      closeCamera();
      dom.fileInput.click();
    });
    dom.camShutterBtn.addEventListener('click', handleCameraShutter);

    // Tap-to-focus ring feedback on live preview
    if (dom.camStage) {
      dom.camStage.addEventListener('click', function (e) {
        if (!state.camReady || e.target.closest('button') || !dom.camFocus) return;
        var rect = dom.camStage.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;
        dom.camFocus.style.left = x + 'px';
        dom.camFocus.style.top = y + 'px';
        dom.camFocus.hidden = true;
        void dom.camFocus.offsetWidth;
        dom.camFocus.hidden = false;
      });
    }

    dom.camOverlay.addEventListener('click', function (e) {
      var modeBtn = e.target.closest('[data-cam-mode]');
      if (!modeBtn || state.camRecording) return;
      var nextMode = modeBtn.getAttribute('data-cam-mode');
      if (nextMode && nextMode !== state.camMode) {
        if (nextMode === 'video' && currentKind() === 'photo') {
          showAlert('Start over first to record a video.', 'error');
          return;
        }
        state.camMode = nextMode;
        updateCameraModeButtons();
        startCameraStream();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !dom.camOverlay.hidden) closeCamera();
    });

    document.addEventListener('hshs:auth', syncAuthUI);
    window.addEventListener('pagehide', function () {
      stopCameraStream();
      revokeAllItems();
    });
  }

  /* ── Boot ───────────────────────────────────────────────── */

  function boot() {
    applyFromParam();
    updateCounters();
    renderDestinations();
    checkSavedDraft();
    syncAuthUI();
    bindEvents();
    goToStep(1, { silent: true });
    loadEvents();
    setTimeout(syncAuthUI, 600);
    setTimeout(syncAuthUI, 1800);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
