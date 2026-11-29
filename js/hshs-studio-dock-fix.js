/**
 * HSHS Studio dock + compose fix
 * Camera dock, desktop sheet, sounds, speed, filters,
 * and a clearer caption / board-picker compose step.
 */
(function () {
  if (window.__hshsStudioDockFix) return;
  window.__hshsStudioDockFix = true;

  var FILTERS = ['none', 'vivid', 'mono', 'warm', 'cool'];
  var SOUNDS = [
    { id: 'none', label: 'Original', artist: 'No extra sound' },
    { id: 'courtyard', label: 'Courtyard Morning', artist: 'Campus Mix' },
    { id: 'assembly', label: 'Assembly Bell', artist: 'HSHS Field' },
    { id: 'drumline', label: 'Sports Drumline', artist: 'House Band' },
    { id: 'choir', label: 'Choir Warmup', artist: 'Music Dept' },
    { id: 'study', label: 'Night Study', artist: 'Library Hours' },
    { id: 'friday', label: 'Friday Anthem', artist: 'Prefect Mix' },
    { id: 'rain', label: 'Campus Rain', artist: 'Field Recording' }
  ];
  var DEST_META = {
    gallery: { icon: 'fa-images', hint: 'For You · campus feed' },
    photos: { icon: 'fa-camera', hint: 'Still moments' },
    buzz: { icon: 'fa-play', hint: 'Long school videos' },
    vibe: { icon: 'fa-bolt', hint: 'Short clips · vertical' },
    spotlight: { icon: 'fa-trophy', hint: 'Featured wall' },
    memories: { icon: 'fa-heart', hint: 'Keep this day' },
    trending: { icon: 'fa-fire', hint: 'Rising on campus' }
  };

  function filterStyle(name) {
    var map = {
      vivid: 'saturate(1.45) contrast(1.12)',
      mono: 'grayscale(1) contrast(1.08)',
      warm: 'sepia(0.38) saturate(1.25) brightness(1.05)',
      cool: 'hue-rotate(18deg) saturate(1.2) brightness(1.03)'
    };
    return map[String(name || '')] || '';
  }
  function isDesktop() {
    try { return window.matchMedia('(min-width: 1025px)').matches; } catch (e) { return false; }
  }
  function studioRoot() { return document.getElementById('hshsStudio'); }
  function getDraft() {
    return window.__hshsStudioDraft || (window.__hshsStudioDraft = {
      filter: 'none', speed: 1, soundId: 'none', deskCamStarted: false
    });
  }
  function applyLook(el, draft) {
    if (!el) return;
    var st = filterStyle(draft.filter);
    el.style.filter = st || '';
    el.classList.remove('hshs-filter-vivid', 'hshs-filter-mono', 'hshs-filter-warm', 'hshs-filter-cool');
    if (draft.filter && draft.filter !== 'none') el.classList.add('hshs-filter-' + draft.filter);
    if (el.tagName === 'VIDEO' && draft.speed && draft.speed !== 1) {
      try { el.playbackRate = Number(draft.speed) || 1; } catch (e) {}
    }
  }
  function stopTone() {
    try { if (window.__hshsToneOsc) { window.__hshsToneOsc.stop(); window.__hshsToneOsc = null; } } catch (e) {}
    try { if (window.__hshsPreviewAudio) { window.__hshsPreviewAudio.pause(); window.__hshsPreviewAudio = null; } } catch (e) {}
  }
  function playSound(id) {
    stopTone();
    if (!id || id === 'none') return;
    var base = '';
    try {
      var s = document.querySelector('script[src*="hshs-studio"]');
      if (s && s.src) base = s.src.replace(/js\/[^?]+.*$/, '');
    } catch (e) {}
    var a = new Audio(base + 'assets/sounds/' + id + '.mp3');
    a.volume = 0.5; a.loop = true;
    window.__hshsPreviewAudio = a;
    a.play().catch(function () {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        var ctx = window.__hshsToneCtx || new Ctx();
        window.__hshsToneCtx = ctx;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var tones = { courtyard: 392, assembly: 523, drumline: 196, choir: 440, study: 330, friday: 294, rain: 220 };
        osc.frequency.value = tones[id] || 360;
        gain.gain.value = 0.04;
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start();
        window.__hshsToneOsc = osc;
        setTimeout(function () { try { osc.stop(); } catch (e) {} }, 1000);
      } catch (e) {}
    });
  }
  function proxyAct(root, act) {
    var all = root.querySelectorAll('[data-act="' + act + '"]');
    var target = null;
    for (var i = 0; i < all.length; i++) {
      if (!all[i].closest('.hshs-cam-dock')) { target = all[i]; break; }
    }
    if (!target && all.length) target = all[0];
    if (target) target.click();
  }

  function enhanceComposeBoards(root) {
    if (!root) return;
    var existing = root.querySelector('.hshs-board-grid');
    var chips = root.querySelectorAll('.hshs-create-form [data-board]');
    if (!chips.length) return;

    if (existing) {
      Array.prototype.forEach.call(chips, function (chip) {
        var id = chip.getAttribute('data-board');
        var card = existing.querySelector('[data-board-card="' + id + '"]');
        if (card) card.classList.toggle('is-on', chip.classList.contains('is-on'));
      });
      return;
    }

    var postField = null;
    root.querySelectorAll('.hshs-create-form .hshs-field').forEach(function (f) {
      if (f.querySelector('[data-board]')) postField = f;
    });
    if (!postField) return;

    var grid = document.createElement('div');
    grid.className = 'hshs-board-grid';
    Array.prototype.forEach.call(chips, function (chip) {
      var id = chip.getAttribute('data-board');
      var meta = DEST_META[id] || { icon: 'fa-share-nodes', hint: '' };
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'hshs-board-card' + (chip.classList.contains('is-on') ? ' is-on' : '');
      card.setAttribute('data-board-card', id);
      card.innerHTML =
        '<span class="hshs-board-ico"><i class="fas ' + meta.icon + '"></i></span>' +
        '<span class="hshs-board-copy"><strong>' + (chip.textContent || id) + '</strong>' +
        (meta.hint ? '<small>' + meta.hint + '</small>' : '') + '</span>' +
        '<span class="hshs-board-check" aria-hidden="true"><i class="fas fa-check"></i></span>';
      card.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var on = chip.classList.contains('is-on');
        var selectedCount = root.querySelectorAll('.hshs-create-form [data-board].is-on').length;
        if (on && selectedCount <= 1) {
          card.classList.add('is-pulse');
          setTimeout(function () { card.classList.remove('is-pulse'); }, 280);
          return;
        }
        chip.click();
      });
      grid.appendChild(card);
    });

    var wrap = postField.querySelector('.hshs-chip-wrap');
    if (wrap) {
      wrap.classList.add('hshs-chip-wrap--hidden');
      wrap.setAttribute('aria-hidden', 'true');
    }

    var label = postField.querySelector(':scope > span');
    if (label) {
      label.textContent = 'Post to';
      if (!postField.querySelector('.hshs-board-help')) {
        var help = document.createElement('p');
        help.className = 'hshs-board-help';
        help.textContent = 'Choose where this appears. You can pick more than one.';
        label.insertAdjacentElement('afterend', help);
      }
    }
    var helpEl = postField.querySelector('.hshs-board-help');
    if (helpEl) helpEl.insertAdjacentElement('afterend', grid);
    else if (label) label.insertAdjacentElement('afterend', grid);
    else postField.appendChild(grid);

    var captionField = root.querySelector('.hshs-caption-field');
    if (captionField) {
      captionField.classList.add('is-polished');
      var ta = captionField.querySelector('#hshsCaption');
      if (ta) {
        ta.rows = 3;
        ta.setAttribute('placeholder', 'What is happening on campus?');
      }
    }
  }

  function ensureSoundSheet(root, draft) {
    if (root.querySelector('#hshsSoundSheet')) return;
    var sheet = document.createElement('div');
    sheet.className = 'hshs-sound-sheet';
    sheet.id = 'hshsSoundSheet';
    sheet.innerHTML =
      '<div class="hshs-sound-card"><header><strong>Add sound</strong>' +
      '<button type="button" data-dock="close-sounds" aria-label="Close">×</button></header>' +
      '<div class="hshs-sound-list">' +
      SOUNDS.map(function (s) {
        return '<button type="button" class="hshs-sound-item' + (draft.soundId === s.id ? ' is-on' : '') +
          '" data-dock="pick-sound" data-sound="' + s.id + '"><strong>' + s.label +
          '</strong><small>' + s.artist + '</small></button>';
      }).join('') +
      '</div></div>';
    root.appendChild(sheet);
  }

  function ensureDeskSheet(root) {
    if (root.querySelector('#hshsDeskStartWrap') || !isDesktop()) return;
    if (getDraft().deskCamStarted) return;
    var wrap = document.createElement('div');
    wrap.className = 'hshs-desk-start';
    wrap.id = 'hshsDeskStartWrap';
    wrap.innerHTML =
      '<div id="hshsDeskStart">' +
      '<button type="button" class="hshs-desk-start-x" data-dock="desk-close" aria-label="Close"><i class="fas fa-xmark"></i></button>' +
      '<div class="hshs-desk-drop" data-dock="desk-pick" id="hshsDeskDrop">' +
      '<i class="fas fa-cloud-arrow-up"></i><strong>Drop a photo or video</strong>' +
      '<small>or click to browse from this computer</small></div>' +
      '<div style="display:flex;gap:10px;justify-content:center;margin-top:18px;flex-wrap:wrap">' +
      '<button type="button" class="hshs-create-go" data-dock="desk-cam" style="min-width:160px">Use camera</button>' +
      '<button type="button" data-dock="desk-pick" style="min-height:44px;padding:0 18px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--ink);font-weight:700;cursor:pointer">Browse files</button>' +
      '</div>' +
      '<input type="file" id="hshsUploadFileDesk" accept="image/*,video/*" hidden></div>';
    root.appendChild(wrap);
  }

  function rebuildDock(root) {
    var cam = root.querySelector('.hshs-cam');
    if (!cam) return;
    var draft = getDraft();
    root.querySelectorAll('.hshs-cam-rail, .hshs-cam-bottom').forEach(function (el) { el.style.display = 'none'; });
    if (cam.querySelector('.hshs-cam-dock')) {
      var speedBtn = cam.querySelector('[data-dock="speed"] span');
      if (speedBtn) speedBtn.textContent = (draft.speed || 1) + 'x';
      var filterBtn = cam.querySelector('[data-dock="filter"] span');
      if (filterBtn) filterBtn.textContent = draft.filter === 'none' ? 'Filter' : draft.filter;
      applyLook(document.getElementById('hshsCamVideo'), draft);
      return;
    }
    var modeOn = cam.querySelector('.hshs-cam-modes button.is-on');
    var mode = modeOn ? modeOn.getAttribute('data-mode') : 'photo';
    var isPhoto = mode === 'photo' || mode === 'post';
    var dock = document.createElement('div');
    dock.className = 'hshs-cam-dock';
    var tools = document.createElement('div');
    tools.className = 'hshs-cam-tools';
    var toolSpecs = [
      { icon: 'fa-arrows-rotate', label: 'Flip', proxy: 'flip' },
      { icon: 'fa-clock', label: 'Timer', proxy: 'timer' }
    ];
    if (!isPhoto) {
      toolSpecs.push({ icon: 'fa-hourglass-half', label: 'Dur', proxy: 'duration' });
      toolSpecs.push({ icon: 'fa-gauge-high', label: (draft.speed || 1) + 'x', dock: 'speed' });
    }
    toolSpecs.push({ icon: 'fa-bolt', label: 'Flash', proxy: 'flash' });
    toolSpecs.push({ icon: 'fa-wand-magic-sparkles', label: draft.filter === 'none' ? 'Filter' : draft.filter, dock: 'filter' });
    toolSpecs.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      if (t.dock) b.setAttribute('data-dock', t.dock);
      if (t.proxy) b.setAttribute('data-dock', 'proxy-' + t.proxy);
      b.innerHTML = '<i class="fas ' + t.icon + '"></i><span>' + t.label + '</span>';
      tools.appendChild(b);
    });
    dock.appendChild(tools);
    var row = document.createElement('div');
    row.className = 'hshs-cam-shutter-row';
    var add = document.createElement('label');
    add.className = 'hshs-cam-gallery';
    add.innerHTML = '<i class="fas fa-images"></i><span>Add</span>';
    add.addEventListener('click', function (e) {
      e.preventDefault();
      var input = document.getElementById('hshsUploadFile');
      if (input) input.click();
    });
    row.appendChild(add);
    var oldShutter = cam.querySelector('.hshs-cam-bottom [data-act="snap"], .hshs-cam-bottom [data-act="record"]');
    var shutter = document.createElement('button');
    shutter.type = 'button';
    shutter.className = 'hshs-cam-shutter' + (oldShutter && oldShutter.classList.contains('is-rec') ? ' is-rec' : '') +
      (oldShutter && oldShutter.classList.contains('is-on') ? ' is-on' : '');
    shutter.innerHTML = '<span></span>';
    shutter.addEventListener('click', function (e) {
      e.preventDefault();
      var target = cam.querySelector('.hshs-cam-bottom [data-act="snap"], .hshs-cam-bottom [data-act="record"]');
      if (target) target.click();
    });
    row.appendChild(shutter);
    var sound = document.createElement('button');
    sound.type = 'button';
    sound.className = 'hshs-cam-gallery';
    sound.setAttribute('data-dock', 'sounds');
    sound.innerHTML = '<i class="fas fa-music"></i><span>Sound</span>';
    row.appendChild(sound);
    dock.appendChild(row);
    var modes = cam.querySelector('.hshs-cam-modes');
    if (modes) dock.appendChild(modes);
    cam.appendChild(dock);
    var topSound = cam.querySelector('.hshs-cam-sound');
    if (topSound) { topSound.setAttribute('data-dock', 'sounds'); topSound.removeAttribute('data-act'); }
    applyLook(document.getElementById('hshsCamVideo'), draft);
  }

  function wireDockClicks(root) {
    if (root.__dockWired) return;
    root.__dockWired = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-dock]');
      if (!t) return;
      var act = t.getAttribute('data-dock');
      var draft = getDraft();
      if (act && act.indexOf('proxy-') === 0) {
        e.preventDefault(); e.stopPropagation();
        proxyAct(root, act.slice(6));
        return;
      }
      if (act === 'sounds') { e.preventDefault(); e.stopPropagation(); ensureSoundSheet(root, draft); return; }
      if (act === 'close-sounds') {
        e.preventDefault(); stopTone();
        var sh = document.getElementById('hshsSoundSheet');
        if (sh) sh.remove();
        return;
      }
      if (act === 'pick-sound') {
        e.preventDefault();
        draft.soundId = t.getAttribute('data-sound') || 'none';
        playSound(draft.soundId);
        var sheet = document.getElementById('hshsSoundSheet');
        if (sheet) sheet.remove();
        var sel = document.getElementById('hshsSound');
        if (sel) { sel.value = draft.soundId; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        return;
      }
      if (act === 'filter') {
        e.preventDefault();
        var i = FILTERS.indexOf(draft.filter || 'none');
        draft.filter = FILTERS[(i + 1) % FILTERS.length];
        var fsel = document.getElementById('hshsFilter');
        if (fsel) { fsel.value = draft.filter; fsel.dispatchEvent(new Event('change', { bubbles: true })); }
        applyLook(document.getElementById('hshsCamVideo'), draft);
        applyLook(document.getElementById('hshsComposeVideo'), draft);
        applyLook(root.querySelector('.hshs-create-preview img'), draft);
        applyLook(root.querySelector('.hshs-create-preview video'), draft);
        rebuildDock(root);
        return;
      }
      if (act === 'speed') {
        e.preventDefault();
        proxyAct(root, 'speed');
        var speeds = [0.5, 1, 1.5, 2];
        var si = speeds.indexOf(Number(draft.speed) || 1);
        draft.speed = speeds[(si + 1) % speeds.length];
        applyLook(document.getElementById('hshsCamVideo'), draft);
        applyLook(document.getElementById('hshsComposeVideo'), draft);
        rebuildDock(root);
        return;
      }
      if (act === 'desk-cam') {
        e.preventDefault();
        draft.deskCamStarted = true;
        root.classList.add('is-desk-cam');
        var wrap = document.getElementById('hshsDeskStartWrap');
        if (wrap) wrap.remove();
        var retry = root.querySelector('[data-act="retry-cam"]');
        if (retry) retry.click();
        return;
      }
      if (act === 'desk-pick') {
        e.preventDefault();
        draft.deskCamStarted = true;
        root.classList.add('is-desk-cam');
        var wrap2 = document.getElementById('hshsDeskStartWrap');
        if (wrap2) wrap2.remove();
        var input = document.getElementById('hshsUploadFile') || document.getElementById('hshsUploadFileDesk');
        if (input) input.click();
        return;
      }
      if (act === 'desk-close') {
        e.preventDefault();
        if (typeof window.__hshsCloseUpload === 'function') window.__hshsCloseUpload();
      }
    }, true);
  }

  function enhanceCompose(root) {
    var draft = getDraft();
    var fsel = document.getElementById('hshsFilter');
    if (fsel) draft.filter = fsel.value || draft.filter;
    var ssel = document.getElementById('hshsSound');
    if (ssel) draft.soundId = ssel.value || draft.soundId;
    applyLook(document.getElementById('hshsComposeVideo'), draft);
    applyLook(root.querySelector('.hshs-create-preview img'), draft);
    applyLook(root.querySelector('.hshs-create-preview video'), draft);
    enhanceComposeBoards(root);
  }

  function tick() {
    var root = studioRoot();
    if (!root || root.hidden) return;
    wireDockClicks(root);
    if (root.querySelector('.hshs-cam')) {
      if (isDesktop() && !getDraft().deskCamStarted && !root.querySelector('#hshsDeskStartWrap') && !root.querySelector('.hshs-create')) {
        ensureDeskSheet(root);
      }
      if (!root.querySelector('#hshsDeskStartWrap')) rebuildDock(root);
    }
    if (root.querySelector('.hshs-create')) enhanceCompose(root);
  }

  var obs = new MutationObserver(function () { tick(); });
  function watch() {
    var root = studioRoot();
    if (root && !root.__dockObserved) {
      root.__dockObserved = true;
      obs.observe(root, { childList: true, subtree: true });
      wireDockClicks(root);
      tick();
    }
  }
  function hookOpen() {
    if (typeof window.__hshsOpenUpload !== 'function') return false;
    if (window.__hshsOpenUpload.__dockHooked) return true;
    var orig = window.__hshsOpenUpload;
    function wrapped() {
      var draft = getDraft();
      draft.filter = 'none'; draft.speed = 1; draft.soundId = 'none';
      draft.deskCamStarted = !isDesktop();
      stopTone();
      var result = orig.apply(this, arguments);
      setTimeout(watch, 50);
      setTimeout(tick, 120);
      setTimeout(tick, 400);
      return result;
    }
    wrapped.__dockHooked = true;
    window.__hshsOpenUpload = wrapped;
    return true;
  }
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    if (hookOpen() || tries > 40) clearInterval(iv);
  }, 150);
  document.addEventListener('hshs:foundation-ready', function () { hookOpen(); watch(); });
})();
