(function () {
    if (window.__hshsUpload) return;
    window.__hshsUpload = true;

    var DESTINATIONS = [
        { id: 'gallery', label: 'Gallery', hint: 'For You · campus feed', icon: 'fa-images', page: 'gallery.html', kinds: ['photo', 'video'] },
        { id: 'photos', label: 'Photos', hint: 'Still moments', icon: 'fa-camera', page: 'photos.html', kinds: ['photo'] },
        { id: 'buzz', label: 'Buzz', hint: 'Long school videos', icon: 'fa-play', page: 'videos.html', kinds: ['video'] },
        { id: 'vibe', label: 'Vibe', hint: 'Short clips · vertical', icon: 'fa-bolt', page: 'buzz.html', kinds: ['video'] },
        { id: 'spotlight', label: 'Spotlight', hint: 'Featured wall', icon: 'fa-trophy', page: 'spotlight.html', kinds: ['photo', 'video'] },
        { id: 'memories', label: 'Memories', hint: 'Keep this day', icon: 'fa-heart', page: 'memories.html', kinds: ['photo', 'video'] },
        { id: 'trending', label: 'Trending', hint: 'Rising on campus', icon: 'fa-fire', page: 'trending.html', kinds: ['photo', 'video'] }
    ];

    var SOUNDS = [
        { id: 'none', label: 'Original', artist: 'No extra sound', url: '' },
        { id: 'courtyard', label: 'Courtyard Morning', artist: 'Campus Mix', url: 'assets/sounds/courtyard.mp3' },
        { id: 'assembly', label: 'Assembly Bell', artist: 'HSHS Field', url: 'assets/sounds/assembly.mp3' },
        { id: 'drumline', label: 'Sports Drumline', artist: 'House Band', url: 'assets/sounds/drumline.mp3' },
        { id: 'choir', label: 'Choir Warmup', artist: 'Music Dept', url: 'assets/sounds/choir.mp3' },
        { id: 'study', label: 'Night Study', artist: 'Library Hours', url: 'assets/sounds/study.mp3' },
        { id: 'friday', label: 'Friday Anthem', artist: 'Prefect Mix', url: 'assets/sounds/friday.mp3' },
        { id: 'rain', label: 'Campus Rain', artist: 'Field Recording', url: 'assets/sounds/rain.mp3' }
    ];

    var CLASS_TAGS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'Campus', 'Sports', 'Choir', 'STEM', 'Houses'];
    var DURATIONS = [15, 30, 60];
    var SPEEDS = [0.5, 1, 1.5, 2];

    var step = 'camera';
    var draft = null;
    var publishing = false;
    var stream = null;
    var facing = 'environment';
    var camError = null;
    var CAM_MESSAGES = {
        NotAllowedError: ['Camera access blocked', 'The browser blocked the camera. Check that Camera is allowed for this site, then tap Try again. Or use Choose from gallery.'],
        NotFoundError: ['No camera found', "This device doesn't seem to have a camera."],
        NotReadableError: ['Camera is busy', 'Close other apps using the camera, then tap Try again.']
    };
    function wantsAudio() { return !!draft && draft.mode !== 'photo'; }
    function esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    var recording = false;
    var recorder = null;
    var chunks = [];
    var root = null;
    var audio = null;
    var flashOn = false;
    var recordTimer = null;
    var recordElapsed = 0;

    function defaultClassTag() {
        try {
            var u = window.HshsStore && window.HshsStore.getUser && window.HshsStore.getUser();
            if (u && u.classYear) return String(u.classYear);
        } catch (e) {}
        return 'Campus';
    }

    function suggested(kind) {
        if (kind === 'video') return [draft && draft.mode === 'buzz' ? 'buzz' : 'vibe'];
        return ['gallery'];
    }

    function soundLabel(id) {
        var s = SOUNDS.find(function (x) { return x.id === id; });
        return s ? s.label : 'Add sound';
    }

    function ensureRoot() {
        if (root) return root;
        root = document.createElement('div');
        root.id = 'hshsStudio';
        root.className = 'hshs-studio';
        root.hidden = true;
        document.body.appendChild(root);
        ensureCss();
        return root;
    }

    function ensureCss() {
        if (document.getElementById('hshs-studio-css')) return;
        var link = document.createElement('link');
        link.id = 'hshs-studio-css';
        link.rel = 'stylesheet';
        var base = '';
        try {
            var s = document.querySelector('script[src*="hshs-upload"]');
            if (s && s.src) base = s.src.replace(/js\/hshs-upload\.js.*$/, '');
        } catch (e) {}
        link.href = (base || '') + 'css/hshs-studio.css?v=261129compose2';
        document.head.appendChild(link);
    }

    function stopCam() {
        if (stream) {
            stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
            stream = null;
        }
        if (recordTimer) { clearInterval(recordTimer); recordTimer = null; }
        recording = false;
        recorder = null;
        chunks = [];
        recordElapsed = 0;
    }

    async function startCam() {
        stopCam();
        camError = null;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            camError = { name: 'NotSupportedError' };
            return false;
        }

        var audio = wantsAudio();
        var attempts = [
            { video: true, audio: false },
            { video: { facingMode: facing }, audio: false },
            { video: { facingMode: { ideal: facing } }, audio: false }
        ];
        if (audio) {
            attempts.push({ video: true, audio: true });
            attempts.push({ video: { facingMode: facing }, audio: true });
        }

        var lastError = null;
        for (var i = 0; i < attempts.length; i++) {
            try {
                stream = await navigator.mediaDevices.getUserMedia(attempts[i]);
                camError = null;
                console.log('[HSHS] Camera started with constraints', attempts[i]);
                return true;
            } catch (e) {
                lastError = e;
                console.warn('[HSHS] getUserMedia attempt failed', attempts[i], e && e.name, e && e.message);
            }
        }

        camError = lastError || { name: 'NotAllowedError' };
        stream = null;
        return false;
    }

    function toggleFlash() {
        if (!stream) return;
        var track = stream.getVideoTracks()[0];
        if (!track) return;
        var caps = track.getCapabilities && track.getCapabilities();
        if (caps && caps.torch) {
            flashOn = !flashOn;
            track.applyConstraints({ advanced: [{ torch: flashOn }] }).catch(function () {});
            render();
        }
    }

    function captureStill() {
        var video = document.getElementById('hshsCamVideo');
        if (!video || !stream) return;
        var canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1080;
        canvas.height = video.videoHeight || 1440;
        var ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
            if (!blob) { draft.formatError = 'Could not prepare this photo.'; render(); return; }
            revokeLocalUrl(draft.src); revokeLocalUrl(draft.posterPreviewUrl);
            draft.src = URL.createObjectURL(blob);
            draft.sourceFile = blob;
            draft.kind = 'photo'; draft.mode = 'photo';
            draft.destinations = suggested('photo');
            draft.uploaded = null; draft.uploadedSrc = null; draft.uploadError = '';
            stopCam(); step = 'compose'; loadEvents(); render();
        }, 'image/jpeg', 0.86);
    }

    function toggleRecord() {
        if (recording) {
            if (recorder && recorder.state !== 'inactive') recorder.stop();
            if (recordTimer) { clearInterval(recordTimer); recordTimer = null; }
            recording = false;
            return;
        }
        if (!stream) return;
        chunks = [];
        var mime = '';
        if (window.MediaRecorder && MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) mime = 'video/webm;codecs=vp9';
        else if (window.MediaRecorder && MediaRecorder.isTypeSupported('video/webm')) mime = 'video/webm';
        try {
            recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        } catch (e) {
            render('Recording is not supported on this device.');
            return;
        }
        recorder.ondataavailable = function (e) {
            if (e.data && e.data.size) chunks.push(e.data);
        };
        recorder.onstop = function () {
            var blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
            revokeLocalUrl(draft.src); revokeLocalUrl(draft.posterPreviewUrl);
            draft.src = URL.createObjectURL(blob);
            draft.sourceFile = blob;
            draft.kind = 'video';
            if (draft.mode === 'photo') draft.mode = 'vibe';
            draft.destinations = suggested('video');
            draft.uploaded = null;
            draft.uploadedSrc = null;
            draft.uploadError = '';
            stopCam();
            step = 'compose';
            loadEvents();
            render();
        };
        recorder.start(200);
        recording = true;
        recordElapsed = 0;
        var max = (draft.duration || 15) * 1000;
        recordTimer = setInterval(function () {
            recordElapsed += 100;
            var bar = document.getElementById('hshsRecProgress');
            if (bar) bar.style.width = Math.min(100, (recordElapsed / max) * 100) + '%';
            var t = document.getElementById('hshsRecTime');
            if (t) t.textContent = (recordElapsed / 1000).toFixed(1) + 's';
            if (recordElapsed >= max && recording) {
                if (recorder && recorder.state !== 'inactive') recorder.stop();
                recording = false;
                if (recordTimer) { clearInterval(recordTimer); recordTimer = null; }
            }
        }, 100);
        render();
    }

    function validateSelectedFile(file) {
        var name = String(file && file.name || '').toLowerCase();
        var type = String(file && file.type || '').toLowerCase().split(';')[0];
        var video = type.indexOf('video/') === 0 || /\.(mp4|webm|mov|m4v)$/i.test(name);
        if (/\.(heic|heif|avif)$/i.test(name) || /image\/(heic|heif|avif)/i.test(type)) {
            return 'This format is not supported. Use JPG, PNG or WebP for photos, MP4 or WebM for videos.';
        }
        if (/\.mov$/i.test(name) || type === 'video/quicktime') return 'MOV videos are not supported. Use MP4 or WebM.';
        var allowed = video ? ['video/mp4','video/webm'] : ['image/jpeg','image/png','image/webp','image/gif'];
        if (allowed.indexOf(type) === -1) return 'This format is not supported. Use JPG, PNG or WebP for photos, MP4 or WebM for videos.';
        var max = video ? 100 * 1024 * 1024 : 50 * 1024 * 1024;
        if (file && file.size > max) return video ? 'This video is over 100 MB. Choose a smaller MP4 or WebM video.' : 'This photo is over 50 MB. Choose a smaller JPG, PNG or WebP image.';
        return '';
    }

    function fileToDataUrl(file) {
        return new Promise(function (resolve, reject) {
            if (!file) return reject(new Error('No file selected'));
            var isVideo = (file.type || '').indexOf('video/') === 0;
            var sourceUrl = URL.createObjectURL(file);
            if (isVideo) return resolve({ kind: 'video', src: sourceUrl, file: file });
            var img = new Image();
            img.onload = function () {
                var max = 1600, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
                if (w > max || h > max) {
                    var ratio = Math.min(max / w, max / h);
                    w = Math.round(w * ratio); h = Math.round(h * ratio);
                }
                var canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                var ctx = canvas.getContext('2d', { alpha: false });
                if (!ctx) { URL.revokeObjectURL(sourceUrl); return reject(new Error('Image processing is unavailable.')); }
                ctx.drawImage(img, 0, 0, w, h);
                canvas.toBlob(function (blob) {
                    URL.revokeObjectURL(sourceUrl);
                    if (!blob) return reject(new Error('Could not prepare this photo.'));
                    resolve({ kind: 'photo', src: URL.createObjectURL(blob), file: blob, width: w, height: h });
                }, 'image/jpeg', 0.86);
            };
            img.onerror = function () { URL.revokeObjectURL(sourceUrl); reject(new Error('This image could not be opened.')); };
            img.src = sourceUrl;
        });
    }

    function handleFile(f) {
        var problem = validateSelectedFile(f);
        if (problem) { draft.formatError = problem; render(); return; }
        draft.formatError = '';
        fileToDataUrl(f).then(function (data) {
            revokeLocalUrl(draft.src); revokeLocalUrl(draft.posterPreviewUrl);
            draft.kind = data.kind;
            draft.src = data.src;
            draft.sourceFile = data.file || null;
            draft.uploaded = null; draft.uploadedSrc = null; draft.uploadError = '';
            draft.posterUploaded = null; draft.posterSrc = null;
            if (data.kind === 'video') { if (draft.mode === 'photo') draft.mode = 'vibe'; }
            else draft.mode = 'photo';
            draft.destinations = suggested(data.kind);
            if (!draft.classTag) draft.classTag = defaultClassTag();
            stopCam(); step = 'compose'; loadEvents(); render();
        }).catch(function (error) {
            draft.formatError = error && error.message || 'Could not open this file.';
            render();
        });
    }

    function showProgress(onCancel) {
        var el = document.createElement('div');
        el.className = 'hshs-studio-progress';
        el.innerHTML = '<div class="hshs-studio-progress-card" role="status" aria-live="polite"><strong>Preparing your post</strong><div class="hshs-up-track"><i></i></div><b class="hshs-up-percent">0%</b><span class="hshs-up-stage">Checking file</span><button type="button" class="hshs-up-cancel">Cancel upload</button></div>';
        (root || document.body).appendChild(el);
        var bar = el.querySelector('.hshs-up-track i'), pct = el.querySelector('.hshs-up-percent'), stage = el.querySelector('.hshs-up-stage'), cancel = el.querySelector('.hshs-up-cancel');
        if (cancel) cancel.onclick = function () { if (onCancel) onCancel(); };
        function remove() { if (el.parentNode) el.parentNode.removeChild(el); }
        return {
            set: function (value, label) {
                var n = Math.max(0, Math.min(100, Number(value) || 0));
                if (bar) bar.style.width = n + '%';
                if (pct) pct.textContent = Math.round(n) + '%';
                if (stage) stage.textContent = label || 'Uploading';
            },
            done: remove, hide: remove,
            fail: function (message) { remove(); if (draft) draft.uploadError = message || 'Upload failed'; },
            lockCancel: function () { if (cancel) { cancel.disabled = true; cancel.textContent = 'Saving…'; } }
        };
    }

    function uploadLabel(info) {
        var stage = window.HshsLoading && HshsLoading.stageWord ? HshsLoading.stageWord(info && info.stage) : 'Uploading';
        if (info && info.fileCount > 1) return 'File ' + info.fileIndex + ' of ' + info.fileCount + ' - ' + Math.round(info.percent || 0) + '%';
        return stage;
    }

    function pageMap() {
        var m = {};
        DESTINATIONS.forEach(function (d) { m[d.id] = d.page; });
        return m;
    }

    var CATEGORIES = [
        { id: 'events', label: 'Events' }, { id: 'sports', label: 'Sports' },
        { id: 'academics', label: 'Academics' }, { id: 'clubs', label: 'Clubs' },
        { id: 'arts', label: 'Arts' }, { id: 'music', label: 'Music' },
        { id: 'graduation', label: 'Graduation' }, { id: 'campus', label: 'Campus Life' },
        { id: 'houses', label: 'Houses' }
    ];
    var FILTERS = ['none', 'vivid', 'mono', 'warm', 'cool'];
    function revokeLocalUrl(value) {
        if (typeof value === 'string' && value.indexOf('blob:') === 0) {
            try { URL.revokeObjectURL(value); } catch (e) {}
        }
    }
    function releaseDraftUrls() {
        if (!draft) return;
        revokeLocalUrl(draft.src);
        revokeLocalUrl(draft.posterPreviewUrl);
    }
    function studioUid() {
        return (window.auth && window.auth.currentUser && !window.auth.currentUser.isAnonymous && window.auth.currentUser.uid) ||
            (window.hshsAuthUser && window.hshsAuthUser.uid) || '';
    }
    function draftStorageKey() { var id = studioUid(); return id ? 'hshs_studio_draft_' + id : ''; }
    function hasDraftText() { return !!(draft && (String(draft.caption || '').trim() || String(draft.altText || '').trim() || draft.eventId || draft.userChanged)); }
    function draftSnapshot() {
        return { caption: String(draft.caption || '').slice(0,500), category: draft.category || 'events',
            classTag: draft.classTag || defaultClassTag(), eventId: draft.eventId || '',
            altText: String(draft.altText || '').slice(0,150), destinations: (draft.destinations || []).slice(),
            filter: draft.filter || 'none', soundId: draft.soundId || 'none' };
    }
    function saveDraftNow() {
        var key = draftStorageKey();
        if (!key || !draft) return false;
        try {
            var value = draftSnapshot();
            if (!value.caption && !value.altText && !value.eventId && !draft.userChanged) { localStorage.removeItem(key); return true; }
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) { console.warn('[studio] draft save failed', e); return false; }
    }
    function queueDraftSave() {
        if (!draft) return;
        draft.userChanged = true;
        if (draft.saveTimer) clearTimeout(draft.saveTimer);
        draft.saveTimer = setTimeout(saveDraftNow, 350);
    }
    function readSavedDraft() {
        var key = draftStorageKey();
        if (!key) return null;
        try { var value = JSON.parse(localStorage.getItem(key) || 'null'); return value && typeof value === 'object' ? value : null; }
        catch (e) { return null; }
    }
    function clearSavedDraft() { var key = draftStorageKey(); if (key) try { localStorage.removeItem(key); } catch (e) {} }
    function restoreSavedDraft() {
        if (!draft || !draft.savedDraft) return;
        var v = draft.savedDraft;
        draft.caption = String(v.caption || '').slice(0,500); draft.category = String(v.category || 'events');
        draft.classTag = String(v.classTag || defaultClassTag()); draft.eventId = String(v.eventId || '');
        draft.altText = String(v.altText || '').slice(0,150);
        if (!draft.lockDestinations) draft.destinations = Array.isArray(v.destinations) && v.destinations.length ? v.destinations.slice() : draft.destinations;
        draft.filter = String(v.filter || 'none'); draft.soundId = String(v.soundId || 'none');
        draft.userChanged = true; draft.resumeAvailable = false; queueDraftSave();
    }
    function loadEvents() {
        if (!window.db || typeof window.db.getUpcomingEvents !== 'function') return;
        window.db.getUpcomingEvents(30).then(function (rows) {
            if (!draft) return;
            draft.events = Array.isArray(rows) ? rows : [];
            if (step === 'compose') render();
        }).catch(function () {});
    }
    function captureVideoCover(src, seconds, signal) {
        return new Promise(function (resolve, reject) {
            var video = document.createElement('video'), done = false;
            function finish(error, value) {
                if (done) return; done = true;
                if (signal) signal.removeEventListener('abort', onAbort);
                video.pause(); video.removeAttribute('src'); video.load();
                if (error) reject(error); else resolve(value);
            }
            function onAbort() { finish(Object.assign(new Error('Upload cancelled'), { name: 'AbortError' })); }
            if (signal && signal.aborted) return onAbort();
            if (signal) signal.addEventListener('abort', onAbort, { once: true });
            video.muted = true; video.playsInline = true; video.preload = 'auto';
            function drawFrame() {
                if (done) return;
                try {
                    var width = video.videoWidth || 640, height = video.videoHeight || 360;
                    var scale = Math.min(1, 1280 / Math.max(width, height));
                    var canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
                    var ctx = canvas.getContext('2d', { alpha: false });
                    if (!ctx) return finish(new Error('Could not create the video cover.'));
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    canvas.toBlob(function (blob) {
                        if (!blob) return finish(new Error('Could not encode the video cover.'));
                        finish(null, { file: new File([blob], 'cover.jpg', { type: 'image/jpeg' }), width: width, height: height, duration: Number(video.duration) || 0 });
                    }, 'image/jpeg', 0.84);
                } catch (e) { finish(e); }
            }
            video.onloadedmetadata = function () {
                var duration = Number(video.duration) || 0;
                var time = Math.max(0, Math.min(Number(seconds) || 0, Math.max(0, duration - 0.15)));
                try {
                    if (time <= 0.01) {
                        if (video.readyState >= 2) drawFrame();
                        else video.onloadeddata = drawFrame;
                    } else video.currentTime = time;
                } catch (e) { finish(e); }
            };
            video.onseeked = drawFrame;
            video.onerror = function () { finish(new Error('Could not read this video to create a cover frame.')); };
            video.src = src; video.load();
        });
    }
    function updateCoverPreview() {
        if (!draft || draft.kind !== 'video' || !draft.src) return;
        if (draft.coverPreviewTimer) clearTimeout(draft.coverPreviewTimer);
        draft.coverPreviewTimer = setTimeout(function () {
            captureVideoCover(draft.src, draft.coverTime || 0).then(function (frame) {
                if (!draft || !draft.src) return;
                var oldUrl = draft.posterPreviewUrl || '';
                if (oldUrl.indexOf('blob:') === 0) URL.revokeObjectURL(oldUrl);
                draft.posterPreviewUrl = URL.createObjectURL(frame.file);
                draft.videoDuration = frame.duration || draft.videoDuration || 0;
                draft.videoWidth = frame.width || draft.videoWidth || 0;
                draft.videoHeight = frame.height || draft.videoHeight || 0;
                if (step === 'preview') mountPreviewCard();
            }).catch(function () {});
        }, 180);
    }
    function titleFromCaption(value) {
        var caption = String(value || '').trim();
        if (!caption) return 'Campus moment';
        var first = caption.split(/\r?\n/)[0].trim();
        return (first || caption.slice(0,60)).slice(0,100) || 'Campus moment';
    }
    function authorName() {
        try { var u = window.HshsStore && window.HshsStore.currentUser && window.HshsStore.currentUser(); if (u && (u.name || u.fullName)) return u.name || u.fullName; } catch (e) {}
        return 'Campus student';
    }
    function renderCompose() {
        var boards = DESTINATIONS.filter(function (d) { return d.kinds.indexOf(draft.kind) !== -1; });
        var selected = (draft.destinations || []).filter(function (id) { return boards.some(function (d) { return d.id === id; }); });
        var locked = !!draft.lockDestinations;
        var lockedItem = boards.filter(function (d) { return d.id === selected[0]; })[0] || boards[0];
        var categories = CATEGORIES.map(function (c) {
            return '<button type="button" class="hshs-chip' + (draft.category === c.id ? ' is-on' : '') + '" data-category="' + esc(c.id) + '">' + esc(c.label) + '</button>';
        }).join('');
        var boardChips = boards.map(function (d) {
            return '<button type="button" class="hshs-chip' + (selected.indexOf(d.id) !== -1 ? ' is-on' : '') + '" data-board="' + esc(d.id) + '">' + esc(d.label) + '</button>';
        }).join('');
        var events = '<option value="">No event</option>' + (draft.events || []).map(function (event) {
            var date = event.date ? new Date(event.date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
            return '<option value="' + esc(event.id || '') + '"' + (String(draft.eventId || '') === String(event.id || '') ? ' selected' : '') + '>' + esc(event.title || 'School event') + (date ? ' · ' + esc(date) : '') + '</option>';
        }).join('');
        var media = draft.kind === 'video'
            ? '<video id="hshsComposeVideo" src="' + esc(draft.src || '') + '" muted playsinline controls preload="metadata"></video>'
            : '<img src="' + esc(draft.src || '') + '" alt="' + esc(draft.altText || '') + '">';
        var soundOptions = SOUNDS.map(function (v) {
            return '<option value="' + esc(v.id) + '"' + (draft.soundId === v.id ? ' selected' : '') + '>' + esc(v.label) + '</option>';
        }).join('');
        var filterOptions = FILTERS.map(function (v) {
            return '<option value="' + esc(v) + '"' + (draft.filter === v ? ' selected' : '') + '>' + esc(v === 'none' ? 'Original' : v) + '</option>';
        }).join('');
        return '<div class="hshs-create">' +
            '<header class="hshs-create-head"><button type="button" data-act="back" aria-label="Back">‹</button><strong>New post</strong><button type="button" data-act="preview">Preview</button><button type="button" data-act="close" aria-label="Close">×</button></header>' +
            '<section class="hshs-create-media"><div class="hshs-create-preview">' + media + '</div>' +
                (draft.kind === 'video' ? '<div class="hshs-cover-control"><label for="hshsCoverTime">Cover frame</label><input id="hshsCoverTime" type="range" min="0" max="' + esc(String(draft.videoDuration || 0)) + '" step="0.1" value="' + esc(String(draft.coverTime || 0)) + '"><small>Slide to choose the cover image.</small></div>' : '') +
                '<button type="button" class="hshs-media-preview" data-act="preview">Preview</button></section>' +
            '<section class="hshs-create-content"><div class="hshs-create-form">' +
                '<label class="hshs-field hshs-caption-field"><span>Caption</span><textarea id="hshsCaption" maxlength="500" rows="4" placeholder="What is happening at school?">' + esc(draft.caption || '') + '</textarea><i class="hshs-caption-rule"></i><em id="hshsCaptionCount">' + String((draft.caption || '').length) + '/500</em></label>' +
                '<div class="hshs-field"><span>Post to</span>' + (locked
                    ? '<div class="hshs-row hshs-row-locked"><span>Posting to</span><strong>' + esc(lockedItem ? lockedItem.label : 'Gallery') + '</strong></div>'
                    : '<div class="hshs-chip-wrap">' + boardChips + '</div>') + '</div>' +
                '<div class="hshs-field"><span>Category</span><div class="hshs-chip-wrap hshs-category-chips">' + categories + '</div></div>' +
                '<div class="hshs-form-grid"><label class="hshs-field"><span>Class</span><select id="hshsClassTag">' + CLASS_TAGS.map(function (v) { return '<option value="' + esc(v) + '"' + (draft.classTag === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label>' +
                '<label class="hshs-field"><span>Event album (optional)</span><select id="hshsEvent">' + events + '</select></label></div>' +
                '<label class="hshs-field"><span>Description for accessibility</span><input id="hshsAltText" type="text" maxlength="150" value="' + esc(draft.altText || '') + '" placeholder="Describe the image briefly"></label>' +
                '<div class="hshs-form-grid"><label class="hshs-field"><span>Sound</span><select id="hshsSound">' + soundOptions + '</select></label>' +
                '<label class="hshs-field"><span>Filter</span><select id="hshsFilter">' + filterOptions + '</select></label></div>' +
                (draft.uploadError ? '<div class="hshs-inline-error" role="alert">' + esc(draft.uploadError) + '<button type="button" data-act="retry">Retry</button></div>' : '') +
                '<p class="hshs-safety-line">Only post people who are happy to be shown. No private info.</p></div>' +
                '<div class="hshs-create-bar"><button type="button" class="hshs-create-draft" data-act="save-draft" aria-label="Save draft"><i class="fas fa-folder"></i></button><button type="button" class="hshs-create-go" data-act="create"' + (!draft.src || !selected.length ? ' disabled' : '') + '>Post Moment</button></div></section>' +
            (draft.confirmClose ? '<div class="hshs-close-confirm"><div><strong>Save your changes?</strong><p>Your caption and settings can be kept as a draft.</p><button type="button" data-act="keep-editing">Keep editing</button><button type="button" data-act="save-and-close">Save draft and close</button><button type="button" data-act="close-without-save">Close without saving</button></div></div>' : '') +
        '</div>';
    }
    function renderPreviewStep() {
        return '<div class="hshs-create hshs-preview-step">' +
            '<header class="hshs-create-head"><button type="button" data-act="back-compose" aria-label="Back">‹</button><strong>Preview</strong><button type="button" data-act="back-compose">Edit</button><span aria-hidden="true"></span></header>' +
            '<div class="hshs-preview-body" id="hshsStudioPreview"><p>Loading preview…</p></div>' +
            '<div class="hshs-create-bar"><button type="button" class="hshs-preview-back" data-act="back-compose">Back to edit</button></div>' +
        '</div>';
    }
    function mountPreviewCard() {
        var box = document.getElementById('hshsStudioPreview');
        if (!box || !draft) return;
        function paint() {
            if (!window.HshsGallery || typeof window.HshsGallery.renderPreview !== 'function') { box.textContent = 'Feed preview is not available yet.'; return; }
            var item = { id: 'studio-preview', type: draft.kind === 'video' ? 'video' : 'photo',
                title: titleFromCaption(draft.caption), description: draft.caption || '', alt_text: draft.altText || '',
                category: draft.category || 'events', classTag: draft.classTag || defaultClassTag(),
                author: authorName(), author_id: studioUid(),
                imageUrl: draft.kind === 'video' && draft.posterPreviewUrl ? draft.posterPreviewUrl : draft.src,
                image_url: draft.kind === 'video' && draft.posterPreviewUrl ? draft.posterPreviewUrl : draft.src,
                thumbnailUrl: draft.kind === 'video' && draft.posterPreviewUrl ? draft.posterPreviewUrl : draft.src,
                videoUrl: draft.kind === 'video' ? draft.src : '', video_url: draft.kind === 'video' ? draft.src : '' };
            box.replaceChildren(window.HshsGallery.renderPreview(item));
        }
        if (window.HshsGallery && window.HshsGallery.renderPreview) {
            if (draft.kind === 'video' && !draft.posterPreviewUrl) {
                captureVideoCover(draft.src, draft.coverTime || 0).then(function (frame) {
                    draft.posterPreviewUrl = URL.createObjectURL(frame.file);
                    paint();
                }).catch(paint);
            } else paint();
            return;
        }
        var script = document.createElement('script');
        script.src = '/js/pages/gallery.js?v=261129preview1';
        script.onload = function () {
            if (draft.kind === 'video' && !draft.posterPreviewUrl) {
                captureVideoCover(draft.src, draft.coverTime || 0).then(function (frame) {
                    draft.posterPreviewUrl = URL.createObjectURL(frame.file);
                    paint();
                }).catch(paint);
            } else paint();
        };
        script.onerror = function () { box.textContent = 'Feed preview is not available yet.'; };
        document.head.appendChild(script);
    }
    function bindCompose() {
        root.querySelectorAll('[data-act]').forEach(function (button) {
            button.onclick = function (event) {
                event.preventDefault();
                var action = button.getAttribute('data-act');
                if (action === 'close') { close(); return; }
                if (action === 'back') { step = 'camera'; startCam().then(function () { render(); }); return; }
                if (action === 'preview') { step = 'preview'; render(); return; }
                if (action === 'back-compose') { step = 'compose'; render(); return; }
                if (action === 'boards') { draft.showBoards = !draft.showBoards; render(); return; }
                if (action === 'sound') { draft.showSound = !draft.showSound; render(); return; }
                if (action === 'filter') { draft.showFilter = !draft.showFilter; render(); return; }
                if (action === 'create') { publish(); return; }
                if (action === 'retry') { draft.uploadError = ''; publish(); return; }
                if (action === 'save-draft') { saveDraftNow(); draft.allowClose = true; close(); return; }
                if (action === 'keep-editing') { draft.confirmClose = false; render(); return; }
                if (action === 'close-without-save') { clearSavedDraft(); draft.allowClose = true; close(); return; }
                if (action === 'save-and-close') { saveDraftNow(); draft.allowClose = true; close(); return; }
            };
        });
        root.querySelectorAll('[data-category]').forEach(function (button) {
            button.onclick = function () { draft.category = button.getAttribute('data-category'); queueDraftSave(); render(); };
        });
        root.querySelectorAll('[data-board]').forEach(function (button) {
            button.onclick = function () {
                var id = button.getAttribute('data-board'), list = draft.destinations || [];
                draft.destinations = list.indexOf(id) === -1 ? list.concat([id]) : list.filter(function (v) { return v !== id; });
                queueDraftSave(); render();
            };
        });
        var caption = document.getElementById('hshsCaption');
        if (caption) caption.oninput = function () { draft.caption = caption.value.slice(0,500); var count = document.getElementById('hshsCaptionCount'); if (count) count.textContent = draft.caption.length + '/500'; queueDraftSave(); };
        var classTag = document.getElementById('hshsClassTag');
        if (classTag) classTag.onchange = function () { draft.classTag = classTag.value; queueDraftSave(); };
        var event = document.getElementById('hshsEvent');
        if (event) event.onchange = function () { draft.eventId = event.value; queueDraftSave(); };
        var alt = document.getElementById('hshsAltText');
        if (alt) alt.oninput = function () { draft.altText = alt.value.slice(0,150); queueDraftSave(); };
        var sound = document.getElementById('hshsSound');
        if (sound) sound.onchange = function () { draft.soundId = sound.value; queueDraftSave(); render(); };
        var filter = document.getElementById('hshsFilter');
        if (filter) filter.onchange = function () { draft.filter = filter.value; queueDraftSave(); render(); };
        var video = document.getElementById('hshsComposeVideo'), cover = document.getElementById('hshsCoverTime');
        if (video) video.onloadedmetadata = function () {
            draft.videoDuration = Number(video.duration) || 0; draft.videoWidth = video.videoWidth || 0; draft.videoHeight = video.videoHeight || 0;
            if (!draft.coverTime) draft.coverTime = Math.min(1, draft.videoDuration / 2);
            if (cover) { cover.max = String(Math.max(0,draft.videoDuration)); cover.value = String(draft.coverTime); }
            updateCoverPreview();
        };
        if (cover) cover.oninput = function () {
            draft.coverTime = Number(cover.value) || 0; draft.posterUploaded = null; draft.posterSrc = null;
            if (draft.posterPreviewUrl && draft.posterPreviewUrl.indexOf('blob:') === 0) URL.revokeObjectURL(draft.posterPreviewUrl);
            draft.posterPreviewUrl = '';
            if (video) video.currentTime = draft.coverTime;
            updateCoverPreview();
        };
        if (step === 'preview') mountPreviewCard();
    }
    async function publish() {
        if (!draft || !draft.src || !draft.destinations.length || publishing) return;
        publishing = true;
        var caption = String(draft.caption || '').trim().slice(0,500);
        var ac = new AbortController();
        window.__hshsAbortUpload = function () { try { ac.abort(); } catch (e) {} };
        var progress = showProgress(function () { ac.abort(); });
        try {
            if (!window.HshsStorage || typeof window.HshsStorage.upload !== 'function') throw new Error('Upload storage is not ready');
            if (!draft.sourceFile) throw new Error('Your media file is no longer available. Please choose it again.');
            var up = (draft.uploaded && draft.uploadedSrc === draft.src) ? draft.uploaded : null;
            if (!up || !up.url) {
                up = await window.HshsStorage.upload(draft.sourceFile, { kind: draft.kind, signal: ac.signal,
                    onProgress: function (info) { progress.set(info && info.percent, uploadLabel(info)); } });
                if (!up || !up.url || !/^https?:\/\//i.test(up.url)) throw new Error('No public URL returned from storage');
                draft.uploaded = up; draft.uploadedSrc = draft.src;
            }
            if (ac.signal.aborted) throw Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });
            var mediaUrl = up.url, posterUrl = '', posterKey = '', duration = '';
            if (draft.kind === 'video') {
                var poster = (draft.posterUploaded && draft.posterSrc === draft.src + ':' + String(draft.coverTime || 0)) ? draft.posterUploaded : null;
                if (!poster) {
                    var frame = await captureVideoCover(draft.src, draft.coverTime || 0, ac.signal);
                    draft.videoDuration = frame.duration || draft.videoDuration || 0;
                    draft.videoWidth = frame.width || up.width || 0; draft.videoHeight = frame.height || up.height || 0;
                    poster = await window.HshsStorage.uploadPoster(frame.file, { signal: ac.signal,
                        onProgress: function (info) { progress.set(80 + Math.round((info && info.percent || 0) * .16), 'Uploading cover frame'); } });
                    draft.posterUploaded = poster; draft.posterSrc = draft.src + ':' + String(draft.coverTime || 0);
                }
                posterUrl = poster.url; posterKey = poster.key;
                revokeLocalUrl(draft.posterPreviewUrl);
                draft.posterPreviewUrl = posterUrl;
                duration = String(Math.round((Number(draft.videoDuration) || 0) * 10) / 10);
            }
            if (ac.signal.aborted) throw Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });
            var coverUrl = draft.kind === 'video' ? posterUrl : mediaUrl;
            var payload = {
                type: draft.kind === 'video' ? 'video' : 'photo', title: titleFromCaption(caption), description: caption,
                category: draft.category || 'events', classTag: draft.classTag || defaultClassTag(),
                image: coverUrl, imageUrl: coverUrl, thumbnailUrl: coverUrl,
                videoUrl: draft.kind === 'video' ? mediaUrl : '', mediaKey: up.key || '', mediaProvider: up.provider || 'cloudflare-r2',
                processedKey: draft.kind === 'photo' ? (up.processedKey || '') : '',
                width: draft.kind === 'video' ? (draft.videoWidth || up.width || null) : (up.width || null),
                height: draft.kind === 'video' ? (draft.videoHeight || up.height || null) : (up.height || null),
                posterKey: posterKey, duration: duration, altText: draft.altText || '', eventId: draft.eventId || '',
                destinations: draft.destinations.slice(), soundId: draft.soundId === 'none' ? undefined : draft.soundId,
                filter: draft.filter || 'none'
            };
            progress.set(97, 'Saving post'); progress.lockCancel();
            draft.savedDestinations = draft.savedDestinations || [];
            var recordError = '';
            try {
                if (window.db) {
                    var dests = draft.destinations;
                    var feedBoards = dests.filter(function (d) { return ['gallery','spotlight','memories','trending'].indexOf(d) !== -1; });
                    if (feedBoards.length && draft.savedDestinations.indexOf('posts') === -1 && typeof window.db.createPost === 'function') {
                        if (await window.db.createPost(Object.assign({}, payload, { destinations: feedBoards }))) draft.savedDestinations.push('posts');
                    }
                    if (dests.indexOf('photos') !== -1 && draft.kind === 'photo' && draft.savedDestinations.indexOf('photos') === -1 && typeof window.db.createPhoto === 'function') {
                        if (await window.db.createPhoto(payload)) draft.savedDestinations.push('photos');
                    }
                    if ((dests.indexOf('vibe') !== -1 || dests.indexOf('buzz') !== -1) && draft.kind === 'video' && draft.savedDestinations.indexOf('videos') === -1 && typeof window.db.createVideo === 'function') {
                        if (await window.db.createVideo(payload)) draft.savedDestinations.push('videos');
                    }
                }
            } catch (error) { recordError = error && error.message || 'Database error'; }
            var expected = [];
            if (draft.destinations.some(function (d) { return ['gallery','spotlight','memories','trending'].indexOf(d) !== -1; })) expected.push('posts');
            if (draft.kind === 'photo' && draft.destinations.indexOf('photos') !== -1) expected.push('photos');
            if (draft.kind === 'video' && (draft.destinations.indexOf('vibe') !== -1 || draft.destinations.indexOf('buzz') !== -1)) expected.push('videos');
            if (recordError || !expected.every(function (name) { return draft.savedDestinations.indexOf(name) !== -1; })) {
                draft.uploadError = 'Could not save every destination: ' + (recordError || 'Please retry.');
                progress.hide(); window.__hshsAbortUpload = null; render(); return;
            }
            draft.uploadError = ''; clearSavedDraft(); progress.set(100, 'Published'); progress.done();
            window.__hshsAbortUpload = null; draft.allowClose = true;
            var first = draft.destinations[0], page = pageMap()[first] || 'gallery.html';
            close();
            if (typeof window.__hshsNavigate === 'function') window.__hshsNavigate(page);
            else { var base = location.pathname.indexOf('/index/') !== -1 ? '' : 'index/'; location.href = base + page; }
        } catch (error) {
            window.__hshsAbortUpload = null; progress.hide();
            draft.uploadError = error && error.name === 'AbortError' ? 'Upload cancelled. Your caption and settings are still here.' : (error && error.message || 'Upload failed. Check your connection and retry.');
            queueDraftSave(); render();
        } finally {
            publishing = false;
        }
    }

    function open(opts) {
        opts = opts || {};
        var preferVideo = opts.prefer === 'video' || opts.kind === 'video';
        var mode = opts.mode || (preferVideo ? 'vibe' : 'photo');
        draft = {
            mode: mode, kind: preferVideo ? 'video' : 'photo', src: '',
            soundId: 'none',
            destinations: (opts.destinations && opts.destinations.length) ? opts.destinations.slice() : suggested(preferVideo ? 'video' : 'photo'),
            caption: '', category: 'events', classTag: defaultClassTag(), eventId: '', altText: '',
            filter: 'none', events: [], duration: 15, speed: 1, timer: 0, lockDestinations: !!opts.lockDestinations
        };
        draft.savedDraft = readSavedDraft();
        draft.resumeAvailable = !!draft.savedDraft;
        step = 'camera';
        flashOn = false;
        stopCam();
        var el = ensureRoot();
        el.hidden = false;
        document.body.classList.add('studio-open');
        startCam().then(function () { render(); });
    }

    function close() {
        if (draft && !draft.allowClose && hasDraftText()) {
            draft.confirmClose = true; render(); return false;
        }
        if (draft && draft.saveTimer) clearTimeout(draft.saveTimer);
        releaseDraftUrls();
        stopCam();
        if (audio) { try { audio.pause(); } catch (e) {} }
        if (root) root.hidden = true;
        document.body.classList.remove('studio-open');
        step = 'camera'; draft = null; return true;
    }
    window.__hshsBeforeCloseUpload = function () {
        if (!draft || draft.allowClose || !hasDraftText()) return true;
        draft.confirmClose = true; render(); return false;
    };
    window.addEventListener('beforeunload', function (event) {
        if (draft && !draft.allowClose && hasDraftText()) { saveDraftNow(); event.preventDefault(); event.returnValue = ''; }
    });

    function setMode(mode) {
        draft.mode = mode;
        if (mode === 'photo' || mode === 'post') {
            draft.kind = mode === 'post' ? draft.kind : 'photo';
            if (mode === 'photo') {
                draft.kind = 'photo';
                draft.destinations = suggested('photo');
            }
        } else {
            draft.kind = 'video';
            draft.destinations = suggested('video');
            if (mode === 'vibe') draft.duration = Math.min(draft.duration || 15, 30);
            if (mode === 'buzz') draft.duration = Math.max(draft.duration || 60, 30);
        }
        var needAudio = wantsAudio();
        var hasAudio = !!(stream && stream.getAudioTracks && stream.getAudioTracks().length);
        if (needAudio !== hasAudio) {
            startCam().then(function () { render(); });
            return;
        }
        render();
    }

    function cycleDuration() {
        var i = DURATIONS.indexOf(draft.duration);
        draft.duration = DURATIONS[(i + 1) % DURATIONS.length];
        render();
    }

    function cycleSpeed() {
        var i = SPEEDS.indexOf(draft.speed);
        draft.speed = SPEEDS[(i + 1) % SPEEDS.length];
        render();
    }

    function cycleTimer() {
        var opts = [0, 3, 10];
        var i = opts.indexOf(draft.timer);
        draft.timer = opts[(i + 1) % opts.length];
        render();
    }

    function renderCamera(msg) {
        var mode = draft.mode || 'photo';
        var isPhoto = mode === 'photo';
        var soundText = draft.soundId === 'none' ? 'Add sound' : soundLabel(draft.soundId);
        var html = '';
        html += '<div class="hshs-cam">';
        html += '<div class="hshs-cam-stage">';
        html += '<video id="hshsCamVideo" playsinline muted autoplay></video>';
        html += '<div class="hshs-cam-recbar"><i id="hshsRecProgress"></i></div>';
        if (recording) html += '<div class="hshs-cam-rectime" id="hshsRecTime">0.0s</div>';
        var noCam = !stream && !!camError;
        if (noCam) {
            var p = CAM_MESSAGES[camError.name] || ['Camera unavailable', 'You can still pick a photo or video from your gallery.'];
            html += '<div class="cam-fallback" id="camFallback"><div class="cam-fallback__icon" aria-hidden="true">📷</div><h2>' + esc(p[0]) + '</h2><p>' + esc(p[1]) + '</p><button type="button" class="cam-fallback__primary" data-act="pick-gallery">Choose from gallery</button><button type="button" class="cam-fallback__ghost" data-act="retry-cam">Try camera again</button></div>';
        } else if (msg) {
            html += '<div class="hshs-cam-msg">' + esc(msg) + '</div>';
        }
        html += '</div>';
        html += '<div class="hshs-cam-top">';
        html += '<button type="button" class="hshs-cam-icon" data-act="close" aria-label="Close"><i class="fas fa-xmark"></i></button>';
        html += '<button type="button" class="hshs-cam-sound" data-act="sounds"><i class="fas fa-music"></i> ' + soundText + '</button>';

        html += '</div>';
        html += '<div class="hshs-cam-rail' + (noCam ? ' cam-disabled' : '') + '">';
        html += '<button type="button" data-act="flip"><i class="fas fa-arrows-rotate"></i><span>Flip</span></button>';
        html += '<button type="button" data-act="timer"><i class="fas fa-clock"></i><span>' + (draft.timer ? draft.timer + 's' : 'Timer') + '</span></button>';
        if (!isPhoto) {
            html += '<button type="button" data-act="duration"><i class="fas fa-hourglass-half"></i><span>' + (draft.duration || 15) + 's</span></button>';
            html += '<button type="button" data-act="speed"><i class="fas fa-gauge-high"></i><span>' + (draft.speed || 1) + 'x</span></button>';
        }
        html += '<button type="button" data-act="flash"><i class="fas fa-bolt"></i><span>Flash</span></button>';
        html += '</div>';
        html += '<div class="hshs-cam-bottom">';
        html += '<label class="hshs-cam-gallery" title="Add from device">';
        html += '<input type="file" id="hshsUploadFile" accept="image/*,video/*" hidden>';
        html += '<i class="fas fa-images"></i><span>Add</span></label>';
        if (!noCam && isPhoto) {
            html += '<button type="button" class="hshs-cam-shutter" data-act="snap" aria-label="Take photo"><span></span></button>';
        } else if (!noCam) {
            html += '<button type="button" class="hshs-cam-shutter is-rec' + (recording ? ' is-on' : '') + '" data-act="record" aria-label="Record"><span></span></button>';
        }
        html += '</div>';
        html += '<div class="hshs-cam-modes">';
        html += '<button type="button" class="' + (mode === 'buzz' ? 'is-on' : '') + '" data-mode="buzz">Video</button>';
        html += '<button type="button" class="' + (mode === 'vibe' ? 'is-on' : '') + '" data-mode="vibe">Vibe</button>';
        html += '<button type="button" class="' + (mode === 'photo' ? 'is-on' : '') + '" data-mode="photo">Photo</button>';
        html += '<button type="button" class="' + (mode === 'post' ? 'is-on' : '') + '" data-mode="post">Post</button>';
        html += '</div></div>';
        if (draft.resumeAvailable) {
            html += '<div class="hshs-resume-sheet"><div><strong>Resume your draft?</strong><p>Your saved caption and settings are ready.</p><button type="button" data-act="resume-draft">Resume draft</button><button type="button" data-act="dismiss-draft">Start fresh</button></div></div>';
        }
        if (draft.formatError) html += '<div class="hshs-format-warning" role="alert">' + esc(draft.formatError) + '</div>';
        return html;
    }

    function render(msg) {
        if (!root || !draft) return;
        if (step === 'camera') root.innerHTML = renderCamera(msg || '');
        else if (step === 'compose') root.innerHTML = renderCompose();
        else if (step === 'preview') root.innerHTML = renderPreviewStep();
        else root.innerHTML = renderCamera(msg || '');
        bind();
    }

    function bind() {
        if (!root) return;
        if (step === 'compose' || step === 'preview') { bindCompose(); return; }
        root.querySelectorAll('[data-act]').forEach(function (b) {
            b.onclick = function (e) {
                e.preventDefault();
                var act = b.getAttribute('data-act');
                if (act === 'close') { close(); return; }
                if (act === 'resume-draft') { restoreSavedDraft(); render(); return; }
                if (act === 'dismiss-draft') { clearSavedDraft(); draft.resumeAvailable = false; draft.savedDraft = null; render(); return; }
                if (act === 'pick-gallery') {
                    var picker = document.getElementById('hshsUploadFile');
                    if (picker) picker.click();
                    return;
                }
                if (act === 'retry-cam') {
                    startCam().then(function () { render(); });
                    return;
                }
                if (act === 'flip') {
                    facing = facing === 'environment' ? 'user' : 'environment';
                    startCam().then(function () { render(); });
                    return;
                }
                if (act === 'timer') { cycleTimer(); return; }
                if (act === 'duration') { cycleDuration(); return; }
                if (act === 'speed') { cycleSpeed(); return; }
                if (act === 'flash') { toggleFlash(); return; }
                if (act === 'snap') {
                    if (draft.timer) {
                        var n = draft.timer;
                        var tick = setInterval(function () {
                            n -= 1;
                            if (n <= 0) { clearInterval(tick); captureStill(); }
                            else {
                                var m = document.querySelector('.hshs-cam-msg');
                                if (m) m.textContent = n;
                                else render(String(n));
                            }
                        }, 1000);
                        render(String(draft.timer));
                    } else captureStill();
                    return;
                }
                if (act === 'record') { toggleRecord(); return; }
            };
        });
        root.querySelectorAll('[data-mode]').forEach(function (b) {
            b.onclick = function () { setMode(b.getAttribute('data-mode')); };
        });
        var file = document.getElementById('hshsUploadFile');
        if (file) file.onchange = function () { if (file.files && file.files[0]) handleFile(file.files[0]); };
        if (step === 'camera' && stream) {
            var video = document.getElementById('hshsCamVideo');
            if (video) { video.srcObject = stream; video.play().catch(function () {}); }
        }
    }

    window.__hshsOpenUpload = open;
    window.__hshsCloseUpload = close;

    document.addEventListener('click', function (e) {
        var t = e.target.closest('[data-open-studio], .js-open-studio, #mobileUploadBtn, .tab-upload, a[href="#upload"]');
        if (!t) return;
        e.preventDefault();
        open();
    });
})();