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
    link.href = '/css/hshs-studio.css?v=261129compose2';
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        script.onload = script.onerror = null;
        if (script.parentNode) script.parentNode.removeChild(script);
        reject(new Error('Timed out loading ' + src));
      }, 8000);
      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.onload = script.onerror = null;
        if (error) reject(error);
        else resolve();
      }
      script.src = src;
      script.async = false;
      script.onload = function () { finish(); };
      script.onerror = function () { finish(new Error('Could not load ' + src)); };
      document.head.appendChild(script);
    });
  }

  function assertStudioReady() {
    if (typeof window.__hshsOpenUpload !== 'function') {
      throw new Error('Upload Studio loaded without its open handler.');
    }
    window.__hshsUpload = {
      __studioLoaded: true,
      open: window.__hshsOpenUpload,
      close: window.__hshsCloseUpload
    };
    return window.__hshsUpload;
  }

  function ensureStudio() {
    if (typeof window.__hshsOpenUpload === 'function') return Promise.resolve(assertStudioReady());
    if (window.__hshsStudioReady) return Promise.resolve(window.__hshsStudioReady).then(assertStudioReady);
    if (window.__hshsStudioBootstrap) return window.__hshsStudioBootstrap;

    window.__hshsStudioBootstrap = new Promise(function (resolve, reject) {
      var script = document.querySelector('script[data-hshs-studio-loader], script[src*="/js/hshs-studio.js"]');

      function waitForReady() {
        if (!window.__hshsStudioReady) {
          reject(new Error('Studio loader finished without exposing its readiness promise.'));
          return;
        }
        Promise.resolve(window.__hshsStudioReady).then(function () {
          try { resolve(assertStudioReady()); } catch (error) { reject(error); }
        }, reject);
      }

      if (script) {
        if (window.__hshsStudioReady) {
          waitForReady();
        } else {
          script.addEventListener('load', waitForReady, { once: true });
          script.addEventListener('error', function () {
            reject(new Error('Could not load the Upload Studio loader.'));
          }, { once: true });
        }
        return;
      }

      script = document.createElement('script');
      script.id = 'hshs-studio-loader';
      script.setAttribute('data-hshs-studio-loader', '1');
      script.src = '/js/hshs-studio.js?v=261203up1';
      script.async = false;
      script.onload = waitForReady;
      script.onerror = function () { reject(new Error('Could not load the Upload Studio loader.')); };
      document.head.appendChild(script);
    }).catch(function (error) {
      window.__hshsStudioBootstrap = null;
      throw error;
    });

    return window.__hshsStudioBootstrap;
  }

  window.__hshsEnsureStudio = ensureStudio;
  function ensureStorage() {
    if (window.HshsStorage && typeof window.HshsStorage.upload === 'function') return Promise.resolve();
    if (window.__hshsStorageLoad) return window.__hshsStorageLoad;
    window.__hshsStorageLoad = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = '/js/storage.js?v=261130audit2';
      script.async = false;
      script.onload = function () {
        if (window.HshsStorage && typeof window.HshsStorage.upload === 'function') resolve();
        else reject(new Error('R2 storage helper did not initialise.'));
      };
      script.onerror = function () { reject(new Error('Could not load R2 storage helper.')); };
      document.head.appendChild(script);
    }).catch(function (error) {
      window.__hshsStorageLoad = null;
      throw error;
    });
    return window.__hshsStorageLoad;
  }

  function loadStudio() {
    ensureStudioCss();
    var loadingReady = window.HshsLoading && window.HshsLoading.pyramid
      ? Promise.resolve()
      : loadScript('/js/components/loading.js?v=261126stale1').catch(function (error) {
          console.warn('[HSHS] Optional loading UI did not load:', error && error.message);
        });

    Promise.all([ensureStorage(), loadingReady])
      .then(ensureStudio)
      .then(function () {
        assertStudioReady();
        document.dispatchEvent(new CustomEvent('hshs:studio-ready'));
      })
      .catch(function (error) {
        console.error('[HSHS] upload studio could not start:', error && error.message);
        document.dispatchEvent(new CustomEvent('hshs:studio-error', {
          detail: { message: error && error.message ? error.message : 'Upload Studio could not start.' }
        }));
      });
  }

  loadStudio();
})();
