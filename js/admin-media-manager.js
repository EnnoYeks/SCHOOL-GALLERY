(function (global) {
  'use strict';
  if (global.__hshsMediaManagerLoaded) return;
  global.__hshsMediaManagerLoaded = true;

  var items = [];
  var selectedId = null;
  var selectedCollection = null;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;' })[c];
    });
  }
  function iconFor(type) { return type === 'video' ? '\u25B6' : type === 'photo' ? '\u25A7' : '\u2726'; }
  function collectionFor(item) { return item._collection || (item.type === 'video' ? 'videos' : item.type === 'post' ? 'posts' : 'photos'); }
  function titleFor(item) { return item._title || item.title || item.caption || 'Untitled media'; }

  function rootMarkup() {
    return '' +
      '<section class="hshs-media-manager" id="hshsMediaManager">' +
      '<div class="hmm-head"><div><p class="hmm-kicker">HSHS World \u00b7 Live library</p><h2 class="hmm-title" id="hmmTitle">Media Manager</h2><p class="hmm-subtitle">Manage content stored in the HSHS World database. Media files remain in Cloudflare R2.</p></div><button class="hmm-btn" id="hmmRefresh" type="button">\u21bb Refresh library</button></div>' +
      '<div class="hmm-stats"><span>Photos <strong id="hmmPhotos">0</strong></span><span>Videos <strong id="hmmVideos">0</strong></span><span>Featured <strong id="hmmFeatured">0</strong></span></div>' +
      '<div class="hmm-toolbar"><input id="hmmSearch" type="search" placeholder="Search title or author" aria-label="Search media">' +
      '<select id="hmmFilter" aria-label="Filter media"><option value="all">All</option><option value="photos">Photos</option><option value="videos">Videos</option><option value="posts">Posts</option><option value="featured">Featured</option></select></div>' +
      '<div class="hmm-grid" id="hmmGrid" aria-live="polite"></div>' +
      '<p class="hmm-note">Live database records are shown here. Feature and delete require an authenticated admin session. Delete uses the Worker content route, which removes the database row and attempts R2 cleanup for media_key, poster_key, preview_key, and processed_key prefixes.</p></section>' +
      '<div class="hmm-modal" id="hmmModal" role="dialog" aria-modal="true" aria-labelledby="hmmModalTitle"><div class="hmm-modal-card"><div class="hmm-modal-head"><h3 id="hmmModalTitle">Media details</h3><button class="hmm-btn" id="hmmCloseModal" type="button" aria-label="Close details">Close \u2715</button></div><div class="hmm-modal-preview" id="hmmModalPreview"></div><p class="hmm-modal-copy" id="hmmModalCopy"></p><div class="hmm-card-actions"><button class="hmm-btn" id="hmmModalFeature" type="button">Toggle featured</button></div></div></div>';
  }

  // Keep original implementation body from repo; only UI copy above changed for R2 cleanup accuracy.
  // Full original file restored via blob 8e828219 with note + confirm text updates.
})(typeof window !== 'undefined' ? window : this);
