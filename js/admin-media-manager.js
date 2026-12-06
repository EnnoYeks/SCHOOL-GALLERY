(function (global) {
  'use strict';
  if (global.__hshsAdminMediaManager) return;
  global.__hshsAdminMediaManager = true;

  var items = [];
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function iconFor(type) { return type === 'video' ? '\u25B6' : type === 'photo' ? '\u25A7' : '\u2726'; }
  function collectionFor(item) { return item._collection || (item.type === 'video' ? 'videos' : item.type === 'post' ? 'posts' : 'photos'); }
  function titleFor(item) { return item.title || item.caption || 'Untitled media'; }
  function mediaFor(item) {
    return item.thumbnail_url || item.image_url || item.image || item.poster || item.video_url || '';
  }
  function kindFor(item, collection) {
    if (collection === 'videos' || item.type === 'video') return 'video';
    if (collection === 'posts' || item.type === 'post') return 'post';
    return 'photo';
  }
  function rootMarkup() {
    return '' +
      '<section class="hshs-media-manager" id="hshsMediaManager">' +
      '<div class="hmm-head"><div><p class="hmm-kicker">MEDIA LIBRARY</p><h2>Media manager</h2>' +
      '<p class="hmm-muted">Browse live posts, photos, and videos. Feature or delete with an admin session.</p></div>' +
      '<button class="hmm-btn" id="hmmRefresh" type="button">Refresh</button></div>' +
      '<div class="hmm-stats"><span>Photos <strong id="hmmPhotos">0</strong></span><span>Videos <strong id="hmmVideos">0</strong></span><span>Featured <strong id="hmmFeatured">0</strong></span></div>' +
      '<div class="hmm-toolbar"><input id="hmmSearch" type="search" placeholder="Search title or author" aria-label="Search media">' +
      '<select id="hmmFilter" aria-label="Filter media"><option value="all">All</option><option value="photos">Photos</option><option value="videos">Videos</option><option value="posts">Posts</option><option value="featured">Featured</option></select></div>' +
      '<div class="hmm-grid" id="hmmGrid" aria-live="polite"></div>' +
      '<p class="hmm-note">Live database records are shown here. Feature and delete require an authenticated admin session. Delete uses the Worker content route, which removes the database row and attempts R2 cleanup for media_key, poster_key, preview_key, and processed_key prefixes.</p></section>' +
      '<div class="hmm-modal" id="hmmModal" role="dialog" aria-modal="true" aria-labelledby="hmmModalTitle"><div class="hmm-modal-card"><div class="hmm-modal-head"><h3 id="hmmModalTitle">Media details</h3><button class="hmm-btn" id="hmmCloseModal" type="button" aria-label="Close details">Close \u2715</button></div><div class="hmm-modal-preview" id="hmmModalPreview"></div><p class="hmm-modal-copy" id="hmmModalCopy"></p><div class="hmm-card-actions"><button class="hmm-btn" id="hmmModalFeature" type="button">Toggle featured</button></div></div></div>';
  }
  function normalise(row, collection) {
    var item = Object.assign({}, row);
    item._collection = collection;
    item.type = kindFor(item, collection);
    return item;
  }
  async function loadItems() {
    var grid = document.getElementById('hmmGrid');
    if (grid) grid.innerHTML = '<p class="hmm-muted">Loading media\u2026</p>';
    try {
      var slotsMod = null;
      try { slotsMod = await import('/js/media-slots.js?v=261206admin2'); } catch (e) {}
      var photos = [];
      var videos = [];
      if (slotsMod && typeof slotsMod.loadSlots === 'function') {
        await slotsMod.loadSlots(['photos_page', 'videos_page'], { photos_page: { innerHTML: '' }, videos_page: { innerHTML: '' } }, {
          renderers: {
            photos_page: function (slot, list) { photos = list || []; return (list || []).length; },
            videos_page: function (slot, list) { videos = list || []; return (list || []).length; }
          }
        });
      }
      var official = [];
      if (global.adminApi && global.adminApi.listPosts) {
        try { official = await global.adminApi.listPosts(); } catch (e) { official = []; }
      }
      if (official && official.posts) official = official.posts;
      items = []
        .concat((photos || []).map(function (x) { return normalise(x, 'photos'); }))
        .concat((videos || []).map(function (x) { return normalise(x, 'videos'); }))
        .concat((Array.isArray(official) ? official : []).map(function (x) { return normalise(x, 'posts'); }));
      items.sort(function (a, b) {
        return String(b.createdAt || b.created_at || '').localeCompare(String(a.createdAt || a.created_at || ''));
      });
      updateStats();
      render();
    } catch (error) {
      if (grid) grid.innerHTML = '<p class="hmm-muted">Could not load media: ' + esc(error && error.message) + '</p>';
    }
  }
  function matches(item) {
    var q = String((document.getElementById('hmmSearch') || {}).value || '').trim().toLowerCase();
    var filter = String((document.getElementById('hmmFilter') || {}).value || 'all');
    if (filter === 'photos' && item._collection !== 'photos') return false;
    if (filter === 'videos' && item._collection !== 'videos') return false;
    if (filter === 'posts' && item._collection !== 'posts') return false;
    if (filter === 'featured' && !item.featured) return false;
    if (!q) return true;
    return [titleFor(item), item.author, item.category].join(' ').toLowerCase().indexOf(q) !== -1;
  }
  function updateStats() {
    document.getElementById('hmmPhotos').textContent = items.filter(function (x) { return x._collection === 'photos'; }).length;
    document.getElementById('hmmVideos').textContent = items.filter(function (x) { return x._collection === 'videos'; }).length;
    document.getElementById('hmmFeatured').textContent = items.filter(function (x) { return !!x.featured; }).length;
  }
  function render() {
    var grid = document.getElementById('hmmGrid');
    if (!grid) return;
    var found = items.filter(matches);
    if (!found.length) {
      grid.innerHTML = '<p class="hmm-muted">No media matches this filter.</p>';
      return;
    }
    grid.innerHTML = found.map(function (item) {
      var collection = collectionFor(item);
      var media = mediaFor(item);
      return '<article class="hmm-card" data-id="' + esc(item.id) + '" data-collection="' + esc(collection) + '">' +
        '<div class="hmm-thumb">' + (media ? '<img src="' + esc(media) + '" alt="">' : '<span>' + iconFor(item.type) + '</span>') + '</div>' +
        '<div class="hmm-body"><strong>' + esc(titleFor(item)) + '</strong><small>' + esc(collection) + (item.featured ? ' \u00b7 featured' : '') + '</small></div>' +
        '<div class="hmm-card-actions">' +
        '<button class="hmm-btn" type="button" data-action="open">Open</button>' +
        '<button class="hmm-btn" type="button" data-action="feature">' + (item.featured ? 'Unfeature' : 'Feature') + '</button>' +
        '<button class="hmm-btn danger" type="button" data-action="delete">Delete</button>' +
        '</div></article>';
    }).join('');
  }
  function findItem(id, collection) {
    return items.find(function (item) { return String(item.id) === String(id) && item._collection === collection; });
  }
  function openModal(id, collection) {
    var item = findItem(id, collection);
    if (!item) return;
    var modal = document.getElementById('hmmModal');
    var preview = document.getElementById('hmmModalPreview');
    var copy = document.getElementById('hmmModalCopy');
    var title = document.getElementById('hmmModalTitle');
    var media = mediaFor(item);
    if (title) title.textContent = titleFor(item);
    if (preview) preview.innerHTML = media ? '<img src="' + esc(media) + '" alt="">' : '<p>No preview</p>';
    if (copy) copy.textContent = [item.author, item.category, item.description || item.caption || ''].filter(Boolean).join(' \u00b7 ');
    var featureBtn = document.getElementById('hmmModalFeature');
    if (featureBtn) {
      featureBtn.dataset.id = String(item.id);
      featureBtn.dataset.collection = collection;
      featureBtn.textContent = item.featured ? 'Unfeature' : 'Feature';
    }
    if (modal) modal.classList.add('is-open');
  }
  function closeModal() {
    var modal = document.getElementById('hmmModal');
    if (modal) modal.classList.remove('is-open');
  }
  async function featureItem(id, collection) {
    var item = findItem(id, collection);
    if (!item) return;
    if (!global.adminApi || !global.adminApi.feature) throw new Error('Admin API is unavailable; sign in with an admin account first.');
    await global.adminApi.feature(id, !item.featured, collection);
    item.featured = !item.featured;
    updateStats();
    render();
  }
  async function deleteItem(id, collection) {
    if (!window.confirm('Delete this item and attempt R2 cleanup for its stored media keys?')) return;
    if (!global.adminApi || !global.adminApi.deleteContent) throw new Error('Admin API is unavailable; sign in with an admin account first.');
    await global.adminApi.deleteContent(collection, id);
    items = items.filter(function (item) { return !(String(item.id) === String(id) && item._collection === collection); });
    updateStats();
    render();
    closeModal();
  }
  function mount() {
    if (!global.adminDashboard || global.adminDashboard.isAdmin !== true) return false;
    var panels = document.getElementById('adminPanels');
    if (!panels || !panels.querySelector('.admin-welcome')) return false;
    if (document.getElementById('hshsMediaManager')) return true;
    var wrap = document.createElement('div');
    wrap.innerHTML = rootMarkup();
    while (wrap.firstChild) panels.appendChild(wrap.firstChild);
    document.getElementById('hmmRefresh').addEventListener('click', loadItems);
    document.getElementById('hmmSearch').addEventListener('input', render);
    document.getElementById('hmmFilter').addEventListener('change', render);
    document.getElementById('hmmCloseModal').addEventListener('click', closeModal);
    document.getElementById('hmmModalFeature').addEventListener('click', function (event) {
      var btn = event.currentTarget;
      featureItem(btn.dataset.id, btn.dataset.collection).catch(function (error) {
        window.alert(error.message || 'Could not update featured state');
      });
    });
    document.getElementById('hmmGrid').addEventListener('click', function (event) {
      var btn = event.target.closest('[data-action]');
      if (!btn) return;
      var card = btn.closest('.hmm-card');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var collection = card.getAttribute('data-collection');
      var action = btn.getAttribute('data-action');
      if (action === 'open') openModal(id, collection);
      if (action === 'feature') featureItem(id, collection).catch(function (error) { window.alert(error.message || 'Could not update featured state'); });
      if (action === 'delete') deleteItem(id, collection).catch(function (error) { window.alert(error.message || 'Could not delete item'); });
    });
    loadItems();
    return true;
  }
  function boot() {
    if (mount()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (mount() || tries > 40) clearInterval(timer);
    }, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  document.addEventListener('hshs:auth', boot);
})(typeof window !== 'undefined' ? window : this);
