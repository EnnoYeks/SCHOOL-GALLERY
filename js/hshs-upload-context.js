/**
 * HSHS upload context — bottom + opens Studio; lock destination to current section.
 */
(function () {
  if (window.__hshsUploadContext) return;
  window.__hshsUploadContext = true;

  var PAGE_DEST = {
    'gallery.html': 'gallery',
    'photos.html': 'photos',
    'videos.html': 'buzz',
    'buzz.html': 'vibe',
    'clips.html': 'vibe',
    'shorts.html': 'vibe',
    'spotlight.html': 'spotlight',
    'memories.html': 'memories',
    'trending.html': 'trending'
  };

  var lockedDest = null;
  var names = {
    gallery: 'Gallery', photos: 'Photos', buzz: 'Buzz', vibe: 'Vibe',
    spotlight: 'Spotlight', memories: 'Memories', trending: 'Trending'
  };

  function destinationFromPath(pathname) {
    var key = window.HshsPaths ? HshsPaths.key(pathname || location.pathname) : ((pathname || location.pathname).split('/').filter(Boolean).pop() || '').toLowerCase().replace(/\.html$/, '');
    if (key === 'videos' || key === 'studio') return 'buzz';
    if (key === 'buzz' || key === 'clips' || key === 'shorts' || key === 'vibe') return 'vibe';
    if (PAGE_DEST[key] ) return PAGE_DEST[key];
    if (PAGE_DEST[key + '.html']) return PAGE_DEST[key + '.html'];
    return null;
  }

  window.__hshsUploadDestinationFromPath = destinationFromPath;

  function applyBoardLock() {
    if (!lockedDest) return;
    var rows = document.querySelectorAll('.hshs-create-form .hshs-row[data-act="boards"]');
    rows.forEach(function (row) {
      var nice = names[lockedDest] || lockedDest;
      row.outerHTML = '<div class="hshs-row hshs-row-locked"><span>Posting to</span><strong>' + nice + '</strong></div>';
    });
  }

  function openForPage(pathname) {
    function openReady() {
      var dest = destinationFromPath(pathname);
      var open = window.__hshsOpenUpload;
      if (typeof open !== 'function') throw new Error('Upload Studio is not ready yet.');
      lockedDest = dest || null;
      if (dest) {
        var preferVideo = dest === 'vibe' || dest === 'buzz';
        open({
          destinations: [dest],
          lockDestinations: true,
          fromPage: dest,
          prefer: preferVideo ? 'video' : undefined
        });
      } else {
        open();
      }
      setTimeout(applyBoardLock, 80);
      setTimeout(applyBoardLock, 400);
      return true;
    }

    if (typeof window.__hshsOpenUpload === 'function') return openReady();

    var ensure = window.__hshsEnsureStudio;
    if (typeof ensure === 'function') {
      return ensure().then(openReady).catch(function (error) {
        console.error('[upload-context] Could not open Upload Studio:', error && error.message);
        return false;
      });
    }

    var ready = window.__hshsStudioReady;
    if (ready) {
      return Promise.resolve(ready).then(openReady).catch(function (error) {
        console.error('[upload-context] Could not open Upload Studio:', error && error.message);
        return false;
      });
    }

    console.warn('[upload-context] Studio loader has not started yet.');
    return false;
  }
  window.__hshsOpenUploadForPage = openForPage;

  function enhanceOpen() {
    var orig = window.__hshsOpenUpload;
    if (typeof orig !== 'function' || orig.__hshsContextWrapped) return;
    function wrapped(opts) {
      opts = opts || {};
      if (opts.lockDestinations || opts.fromPage) {
        lockedDest = opts.fromPage || (opts.destinations && opts.destinations[0]) || lockedDest;
      } else if (!opts.destinations) {
        lockedDest = null;
      }
      var result = orig.call(this, opts);
      setTimeout(applyBoardLock, 80);
      setTimeout(applyBoardLock, 400);
      return result;
    }
    wrapped.__hshsContextWrapped = true;
    window.__hshsOpenUpload = wrapped;
  }


  document.addEventListener('click', function (e) {
    var t = e.target.closest('#openUploadStudio, .tab-upload, [data-open-studio], .js-open-studio, a[href="#upload"]');
    if (!t) return;

    var auth = window.HshsAuthBridge;
    var signedIn = !!(auth && typeof auth.isRealUser === 'function' && auth.isRealUser());
    if (auth && typeof auth.isRealUser === 'function' && !signedIn) {
      // Let the auth bridge handle guests and the initial auth-loading state.
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    if (signedIn) e.stopImmediatePropagation();
    openForPage(location.pathname);
  }, true);

  // When compose UI re-renders (after capture), re-apply lock
  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(function () {
      if (lockedDest) applyBoardLock();
    });
    function watchStudio() {
      var root = document.getElementById('hshsStudio');
      if (root && !root.__hshsContextObserved) {
        root.__hshsContextObserved = true;
        mo.observe(root, { childList: true, subtree: true });
      }
    }
    setInterval(watchStudio, 500);
  }

  function boot() {
    enhanceOpen();
    var n = 0;
    var iv = setInterval(function () {
      enhanceOpen();
      if (++n > 40) clearInterval(iv);
    }, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
