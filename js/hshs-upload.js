/**
 * HSHS Upload Studio loader.
 * Full camera UI lives in js/hshs-studio.js. Context lock is hshs-upload-context.js.
 */
(function () {
  if (window.__hshsUpload && window.__hshsUpload.__studioLoaded) return;

  function installOneRecordGuard() {
    function captureUploadMetadata() {
      var storage = window.HshsStorage;
      if (!storage || typeof storage.uploadFromUrl !== 'function' || storage.__variantCapture) return !!storage;
      var originalUpload = storage.uploadFromUrl.bind(storage);
      storage.uploadFromUrl = async function (src, options) {
        window.__hshsLastUploadMeta = null;
        var result = await originalUpload(src, options);
        window.__hshsLastUploadMeta = result || null;
        return result;
      };
      storage.__variantCapture = true;
      return true;
    }

    function wrap() {
      var storageReady = captureUploadMetadata();
      var db = window.db;
      if (!db) return false;
      if (!db.__oneRecord) {
        db.__oneRecord = true;
        var lastByFunction = {};
        function keyOf(payload) {
          return String((payload && (payload.mediaKey || payload.media_key || payload.imageUrl || payload.image)) || '');
        }
        function shouldSkip(fnName, payload) {
          var k = keyOf(payload);
          var last = lastByFunction[fnName] || { key: '', at: 0 };
          return !!(k && k === last.key && (Date.now() - last.at) < 8000);
        }
        function rememberSuccess(fnName, payload) {
          var k = keyOf(payload);
          if (k) lastByFunction[fnName] = { key: k, at: Date.now() };
        }
        function withVariantKey(payload) {
          var meta = window.__hshsLastUploadMeta;
          if (!meta || !meta.processedKey || !meta.key || keyOf(payload) !== String(meta.key)) return payload;
          return Object.assign({}, payload, {
            processedKey: meta.processedKey,
            width: Number(meta.width) > 0 ? Number(meta.width) : payload.width,
            height: Number(meta.height) > 0 ? Number(meta.height) : payload.height
          });
        }
        ['createPost', 'createPhoto', 'createVideo'].forEach(function (fn) {
          if (typeof db[fn] !== 'function') return;
          var original = db[fn].bind(db);
          db[fn] = function (payload) {
            if (shouldSkip(fn, payload)) {
              console.warn('[HSHS] Skipped duplicate ' + fn + ' for same media');
              return Promise.resolve(null);
            }
            var enriched = withVariantKey(payload);
            var result = original(enriched);
            if (result && typeof result.then === 'function') {
              return result.then(function (value) {
                if (value) rememberSuccess(fn, enriched);
                return value;
              });
            }
            if (result) rememberSuccess(fn, enriched);
            return result;
          };
        });
      }
      return !!db.__oneRecord && storageReady;
    }
    if (!wrap()) {
      var n = 0;
      var iv = setInterval(function () {
        if (wrap() || ++n > 40) clearInterval(iv);
      }, 200);
    }
  }
  installOneRecordGuard();

  function ensureStudioCss() {
    var link = document.getElementById('hshs-studio-css');
    if (!link) {
      link = document.createElement('link');
      link.id = 'hshs-studio-css';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    link.href = '/css/hshs-studio.css?v=261129compose1';
  }

  function loadScript(src) {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
  }

  function loadUploadDiag() {
    if (window.__HSHS_UPLOAD_DIAG_PATCH || document.getElementById('hshs-upload-diag')) return Promise.resolve();
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.id = 'hshs-upload-diag';
      s.src = '/js/hshs-upload-diag.js?v=261129diag1';
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
  }

  function loadStudio() {
    loadUploadDiag();
    ensureStudioCss();
    var ready = window.HshsLoading && window.HshsLoading.pyramid
      ? Promise.resolve()
      : loadScript('/js/components/loading.js?v=261126stale1');
    ready.then(function () {
      var s = document.createElement('script');
      s.src = '/js/hshs-studio.js?v=261129compose1';
      s.async = false;
      s.onload = function () {
        window.__hshsUpload = window.__hshsUpload || {};
        if (typeof window.__hshsOpenUpload === 'function') {
          window.__hshsUpload = {
            __studioLoaded: true,
            open: window.__hshsOpenUpload,
            close: window.__hshsCloseUpload
          };
        }
      };
      s.onerror = function () {
        console.error('[HSHS] camera studio failed to load');
      };
      document.head.appendChild(s);
    });
  }

  loadStudio();
})();
