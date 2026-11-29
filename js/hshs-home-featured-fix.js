/**
 * Prefer admin-pinned (featured) items for Home hero + Featured Today.
 * Falls back to recent media if nothing is pinned yet.
 */
(function () {
  if (window.__hshsHomeFeaturedFix) return;
  window.__hshsHomeFeaturedFix = true;

  function isFeatured(p) {
    return !!(p && (p.featured === true || p.featured === 1 || p.featured === '1' || p.onHome === true));
  }

  function mediaOf(p) {
    if (!p) return '';
    return p.__hshsPreview || p.image || p.imageUrl || p.thumbnailUrl || p.poster ||
      p.videoUrl || p.video_url || p.src || p.url || '';
  }

  function withMedia(list) {
    return (list || []).filter(function (p) {
      var u = mediaOf(p);
      return u && /^https?:\/\//i.test(String(u)) && String(u).indexOf('data:') !== 0;
    });
  }

  function pickFeatured(posts) {
    var pinned = withMedia(posts).filter(isFeatured);
    if (pinned.length) return pinned.slice(0, 6);
    return withMedia(posts).slice(0, 6);
  }

  // Hook paintLoaded if home module already defined it via periodic wait
  function enhance() {
    // Re-run hero when posts land on window cache some pages use
    var grid = document.getElementById('featuredGrid');
    if (!grid) return;

    // If error state and we can recover from HshsStore / db cache later, leave retry
    if (grid.querySelector('.hshs-error') && window.HshsStore) {
      try {
        var state = window.HshsStore.getState && window.HshsStore.getState();
        var posts = (state && state.posts) || [];
        var featured = pickFeatured(posts);
        if (featured.length && typeof window.__hshsPaintHomeFeatured === 'function') {
          window.__hshsPaintHomeFeatured(featured);
        }
      } catch (e) {}
    }
  }

  // Expose helper for home.js path if needed
  window.HshsHomeFeatured = { pick: pickFeatured, isFeatured: isFeatured, mediaOf: mediaOf };

  document.addEventListener('hshs:foundation-ready', enhance);
  setTimeout(enhance, 800);
  setTimeout(enhance, 2000);
})();
