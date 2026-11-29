/** Ensure gallery feed shows card skeletons while media loads. */
(function () {
  if (window.__hshsGallerySkelFix) return;
  window.__hshsGallerySkelFix = true;

  function inject() {
    var feed = document.getElementById('galleryFeed');
    if (!feed) return;
    if (feed.querySelector('.gallery-card')) return;
    if (feed.querySelectorAll('.gallery-skel').length >= 2) return;
    feed.hidden = false;
    feed.setAttribute('aria-busy', 'true');
    var html = '';
    for (var i = 0; i < 4; i++) {
      html += '<article class="gallery-skel" aria-hidden="true">' +
        '<span class="gallery-skel-author"><i></i><b></b></span>' +
        '<span class="gallery-skel-media"></span>' +
        '<span class="gallery-skel-acts"><i></i><i></i><i></i></span></article>';
    }
    feed.innerHTML = html;
  }

  var obs = new MutationObserver(function () {
    var feed = document.getElementById('galleryFeed');
    if (!feed) return;
    if (feed.getAttribute('aria-busy') === 'true' && !feed.querySelector('.gallery-card') && !feed.querySelector('.gallery-skel')) {
      inject();
    }
  });

  function boot() {
    inject();
    var page = document.getElementById('hshs-page');
    if (page) obs.observe(page, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
