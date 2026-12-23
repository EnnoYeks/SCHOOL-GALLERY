(function (global) {
  'use strict';
  if (global.__hshsMediaManagerLoaded) return;
  global.__hshsMediaManagerLoaded = true;

  var items = [];
  var selectedId = null;
  var selectedCollection = null;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function iconFor(type) { return type === 'video' ? '\u25B6' : type === 'photo' ? '\u25A7' : '\u2726'; }
  function collectionFor(item) { return item._collection || (item.type === 'video' ? 'videos' : item.type === 'post' ? 'posts' : 'photos'); }
  function titleFor(item) { return item._title || item.title || item.caption || 'Untitled media'; }
  function mediaFor(item) {
    return item.thumbnail_url || item.image_url || item.image || item.poster || item.video_url || item.src || '';
  }
  function kindFor(item, collection) {
    if (collection === 'videos' || item.type === 'video') return 'video';
    if (collection === 'posts' || item.type === 'post') return 'post';
    return 'photo';
  }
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
  function normalise(row, collection) {
    var item = Object.assign({}, row);
    item._collection = collection;
    item._title = titleFor(item);
    item.type = kindFor(item, collection);
    return item;
  }
  async function loadItems() {
    var grid = document.getElementById('hmmGrid');
    if (grid) grid.innerHTML = '<p class="hmm-muted">Loading media\u2026</p>';
    try {
      var photos = [];
      var videos = [];
      try {
        var slotsMod = await import('/js/media-slots.js?v=261206admin2');
        if (slotsMod && typeof slotsMod.loadSlots === 'function') {
          await slotsMod.loadSlots(['photos_page', 'videos_page'], { photos_page: { innerHTML: '' }, videos_page: { innerHTML: '' } }, {
            renderers: {
              photos_page: function (slot, list) { photos = list || []; return (list || []).length; },
              videos_page: function (slot, list) { videos = list || []; return (list || []).length; }
            }
          });
        }
      } catch (e) {}
      var official = [];
      if (global.adminApi && global.adminApi.listPosts) {
        try {
          var res = await global.adminApi.listPosts();
          official = Array.isArray(res) ? res : (res && res.posts) || [];
        } catch (e) { official = []; }
      }
      items = []
        .concat((photos || []).map(function (x) { return normalise(x, 'photos'); }))
        .concat((videos || []).map(function (x) { return normalise(x, 'videos'); }))
        .concat((official || []).map(function (x) { return normalise(x, 'posts'); }));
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
    var el;
    el = document.getElementById('hmmPhotos'); if (el) el.textContent = items.filter(function (x) { return x._collection === 'photos'; }).length;
    el = document.getElementById('hmmVideos'); if (el) el.textContent = items.filter(function (x) { return x._collection === 'videos'; }).length;
    el = document.getElementById('hmmFeatured'); if (el) el.textContent = items.filter(function (x) { return !!x.featured; }).length;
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
        '<button class="hmm-btn" type="button" data-action="preview" data-id="' + esc(item.id) + '" data-collection="' + esc(collection) + '">Open</button>' +
        '<button class="hmm-btn" type="button" data-action="feature" data-id="' + esc(item.id) + '" data-collection="' + esc(collection) + '">' + (item.featured ? 'Unfeature' : 'Feature') + '</button>' +
        '<button class="hmm-btn danger" type="button" data-action="delete" data-id="' + esc(item.id) + '" data-collection="' + esc(collection) + '">Delete</button>' +
        '</div></article>';
    }).join('');
  }
  function findItem(id, collection) {
    return items.find(function (item) { return String(item.id) === String(id) && item._collection === collection; });
  }
  function openModal(id, collection) {
    var item = findItem(id, collection);
    if (!item) return;
    selectedId = id;
    selectedCollection = collection;
    var modal = document.getElementById('hmmModal');
    var preview = document.getElementById('hmmModalPreview');
    var copy = document.getElementById('hmmModalCopy');
    var title = document.getElementById('hmmModalTitle');
    var media = mediaFor(item);
    if (title) title.textContent = titleFor(item);
    if (preview) preview.innerHTML = media ? '<img src="' + esc(media) + '" alt="">' : '<p>No preview</p>';
    if (copy) copy.textContent = [item.author, item.category, item.description || item.caption || ''].filter(Boolean).join(' \u00b7 ');
    var featureBtn = document.getElementById('hmmModalFeature');
    if (featureBtn) featureBtn.textContent = item.featured ? 'Unfeature' : 'Feature';
    if (modal) modal.classList.add('is-open');
  }
  function closeModal() {
    var modal = document.getElementById('hmmModal');
    if (modal) modal.classList.remove('is-open');
    selectedId = null;
    selectedCollection = null;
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
    var item = findItem(id, collection);
    if (!item) return;
    var ok = global.HshsAdminUI && global.HshsAdminUI.confirm
      ? await global.HshsAdminUI.confirm('Delete "' + item._title + '"? The Worker will remove the database row and attempt R2 cleanup for linked media keys.', 'Delete')
      : false;
    if (!ok) return;
    if (!global.adminApi || !global.adminApi.deleteContent) throw new Error('Admin API is unavailable; sign in with an admin account first.');
    await global.adminApi.deleteContent(collection, id);
    items = items.filter(function (row) { return !(String(row.id) === String(id) && row._collection === collection); });
    updateStats();
    render();
    closeModal();
    if (global.HshsAdminUI && global.HshsAdminUI.toast) global.HshsAdminUI.toast('Media item deleted', 'success');
  }
  function notifyErr(msg) {
    if (global.HshsAdminUI && global.HshsAdminUI.toast) global.HshsAdminUI.toast(msg, 'error');
  }
  function bind() {
    document.getElementById('hmmRefresh').addEventListener('click', loadItems);
    document.getElementById('hmmSearch').addEventListener('input', render);
    document.getElementById('hmmFilter').addEventListener('change', render);
    document.getElementById('hmmGrid').addEventListener('click', function (event) {
      var button = event.target.closest('button[data-action]');
      if (!button) return;
      var id = button.getAttribute('data-id');
      var collection = button.getAttribute('data-collection');
      var action = button.getAttribute('data-action');
      if (action === 'preview') openModal(id, collection);
      if (action === 'feature') featureItem(id, collection).catch(function (e) { notifyErr(e.message || 'Could not update featured state'); });
      if (action === 'delete') deleteItem(id, collection).catch(function (e) { notifyErr(e.message || 'Could not delete item'); });
    });
    document.getElementById('hmmCloseModal').addEventListener('click', closeModal);
    document.getElementById('hmmModal').addEventListener('click', function (event) {
      if (event.target.id === 'hmmModal') closeModal();
    });
    document.getElementById('hmmModalFeature').addEventListener('click', function () {
      if (selectedId != null && selectedCollection) featureItem(selectedId, selectedCollection).catch(function (e) { notifyErr(e.message || 'Could not update featured state'); });
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') closeModal(); });
  }
  function mount() {
    var mountHost = document.getElementById('adminLibraryMount');
    var panels = mountHost || document.getElementById('adminPanels');
    if (!global.adminDashboard || global.adminDashboard.isAdmin !== true) return false;
    if (!panels || (!mountHost && !panels.querySelector('.admin-welcome'))) return false;
    if (document.getElementById('hshsMediaManager')) return true;
    panels.insertAdjacentHTML('beforeend', rootMarkup());
    bind();
    loadItems();
    return true;
  }
  function start() {
    if (mount()) return;
    var observer = new MutationObserver(function () { if (mount()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    global.setTimeout(function () { observer.disconnect(); }, 15000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})(window);
