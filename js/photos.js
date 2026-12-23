(function () {
  'use strict';

  function likedSet() {
    try { return new Set(JSON.parse(localStorage.getItem('hshs-liked-photos') || '[]')); } catch (_) { return new Set(); }
  }
  function saveLiked(set) {
    try { localStorage.setItem('hshs-liked-photos', JSON.stringify([...set])); } catch (_) {}
  }
  function fmt(n) {
    return window.HshsMediaCards && window.HshsMediaCards.formatNumber ? window.HshsMediaCards.formatNumber(n) : String(n || 0);
  }

  class PhotosPage {
    constructor() {
      this.currentFilter = 'all';
      this.query = '';
      this.photos = [];
      this.loading = true;
      this.loadError = false;
      this.grid = document.getElementById('masonryGrid');
      this.ready = this.init();
    }
    async init() {
      this.setupFilters();
      this.setupSearch();
      this.setupModal();
      await this.loadPhotos();
    }
    setupFilters() {
      var self = this;
      document.querySelectorAll('.filter-btn').forEach(function (btn) {
        if (btn.dataset.wired === '1') return;
        btn.dataset.wired = '1';
        btn.addEventListener('click', function () {
          document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          self.currentFilter = btn.getAttribute('data-filter') || 'all';
          self.render();
        });
      });
    }
    async loadPhotos() {
      var grid = document.getElementById('masonryGrid');
      if (!grid) return;
      this.loading = true;
      this.loadError = false;
      grid.hidden = false;
      grid.setAttribute('aria-busy', 'true');
      grid.innerHTML = window.HshsPaint && window.HshsPaint.markup ? window.HshsPaint.markup.feed(6) : '<div class="photos-loading" role="status">Loading photos…</div>';
      if (!grid.dataset.retryWired) {
        grid.dataset.retryWired = '1';
        grid.addEventListener('click', (event) => {
          if (!event.target.closest('[data-photos-retry]')) return;
          this.loadPhotos();
        });
      }
      try {
        var mediaSlots = await import('/js/media-slots.js?v=261202loading2');
        await mediaSlots.loadSlots(['photos_page'], { photos_page: grid }, {
          renderers: {
            photos_page: (slot, items) => {
              var seenMedia = Object.create(null);
              this.photos = (items || []).filter(function (item) {
                return !item.video && !!item.src;
              }).map(function (item) {
                var image = item.src;
                if (!image || seenMedia[image]) return null;
                seenMedia[image] = true;
                return {
                  id: item.id,
                  title: /^(campus moment|hshs moment|campus photo|campus video)$/i.test(String(item.title || item.caption || '').trim()) ? '' : (item.title || item.caption || ''),
                  description: item.description || item.caption || '',
                  image: image,
                  imageUrl: image,
                  thumbnailUrl: image,
                  srcSet: item.srcSet || '',
                  width: item.width || 0,
                  height: item.height || 0,
                  focalX: item.focalX,
                  focalY: item.focalY,
                  likes: Number(item.likes) > 0 ? Number(item.likes) : null,
                  views: Number(item.views) > 0 ? Number(item.views) : null,
                  comments: Number(item.comments) > 0 ? Number(item.comments) : null,
                  createdAt: item.createdAt,
                  author: item.author || '',
                  authorId: item.authorId || '',
                  table: item.table || 'photos',
                  altText: item.altText || '',
                  category: item.category || ''
                };
              }).filter(Boolean);
              this.loading = false;
              this.loadError = false;
              this.render();
              return this.photos.length;
            }
          }
        });
        this.loading = false;
        this.render();
      } catch (error) {
        console.error('[HSHS] Managed photos slot failed:', error);
        this.loading = false;
        this.loadError = true;
        this.photos = [];
        this.render();
      }
    }
    filtered() {
      var list = this.photos.slice();
      var q = this.query.trim().toLowerCase();
      if (q) {
        list = list.filter(function (p) {
          return (p.title || '').toLowerCase().indexOf(q) !== -1 || (p.category || '').toLowerCase().indexOf(q) !== -1;
        });
      }
      if (this.currentFilter === 'popular' || this.currentFilter === 'trending') {
        list.sort(function (a, b) { return ((b.likes || 0) + (b.comments || 0)) - ((a.likes || 0) + (a.comments || 0)); });
      } else if (this.currentFilter === 'recent') {
        list.sort(function (a, b) { return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); });
      } else if (this.currentFilter === 'sports' || this.currentFilter === 'houses' || this.currentFilter === 'campus') {
        list = list.filter(function (p) { return (p.category || '') === this.currentFilter; }, this);
      }
      return list;
    }
    render() {
      var grid = document.getElementById('masonryGrid');
      if (!grid) return;
      var list = this.filtered();
      if (this.loading) { grid.hidden = false; grid.setAttribute('aria-busy', 'true'); return; }
      grid.removeAttribute('aria-busy');
      if (this.loadError) {
        grid.hidden = false;
        grid.innerHTML = '<div class="photos-empty"><strong>Photos could not load</strong><p>Check your connection and try again.</p><button type="button" data-photos-retry>Retry</button></div>';
        return;
      }
      if (!list.length) {
        if (!this.photos.length) {
          grid.hidden = false;
          grid.innerHTML = '<div class="photos-empty"><strong>No photos yet</strong><p>Shared campus moments will appear here.</p></div>';
        } else {
          grid.hidden = false;
          grid.innerHTML = '<div class="photos-empty">No photos match this filter.</div>';
        }
        return;
      }
      grid.hidden = false;
      if (window.HshsMediaCards && window.HshsMediaCards.keyedPhotoUpdate) {
        window.HshsMediaCards.keyedPhotoUpdate(grid, list, this.createPhotoCard.bind(this));
      } else {
        grid.innerHTML = '';
        var frag = document.createDocumentFragment();
        list.forEach(function (photo) {
          var card = this.createPhotoCard(photo);
          if (card) frag.appendChild(card);
        }, this);
        grid.appendChild(frag);
      }
      this.hideEmptyCategoryFilters();
    }
    hideEmptyCategoryFilters() {
      var cats = ['sports', 'houses', 'campus'];
      var have = Object.create(null);
      this.photos.forEach(function (p) { if (p.category) have[p.category] = true; });
      document.querySelectorAll('.filter-btn').forEach(function (btn) {
        var f = btn.getAttribute('data-filter');
        if (cats.indexOf(f) !== -1) btn.hidden = !have[f];
      });
    }
    createPhotoCard(photo) {
      var card = document.createElement('article');
      card.className = 'photo-card';
      card.setAttribute('data-photo-id', String(photo.id || photo.mediaKey || photo.media_key || ''));
      if (photo.width && photo.height) card.style.aspectRatio = String(photo.width) + ' / ' + String(photo.height);
      card.style.setProperty('--photo-dominant', photo.dominantColor || '#10245a');
      card.classList.add('is-loading');
      card.setAttribute('aria-busy', 'true');
      var img = document.createElement('img');
      img.className = 'photo-image';
      img.alt = photo.altText || photo.title || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      if (photo.width) img.width = Number(photo.width);
      if (photo.height) img.height = Number(photo.height);
      if (photo.focalX != null && photo.focalY != null) img.style.objectPosition = (Number(photo.focalX) * 100) + '% ' + (Number(photo.focalY) * 100) + '%';
      var processedBase = photo.processedKey || photo.processed_key || '';
      var availableWidths = [320, 640, 960, 1440].filter(function (width) { return Number(photo.width) >= width; });
      var processedUrl = processedBase && Number(photo.width) >= 320 && window.HshsStorage && window.HshsStorage.publicUrl
        ? window.HshsStorage.publicUrl(processedBase) : '';
      if (photo.srcSet) {
        img.srcset = photo.srcSet;
        img.sizes = '(max-width: 639px) 50vw, (max-width: 1023px) 33vw, (max-width: 1439px) 25vw, 20vw';
        img.src = photo.image || '';
      } else if (processedUrl && availableWidths.length) {
        img.srcset = availableWidths.map(function (width) {
          return window.HshsStorage.publicUrl(processedBase + '-' + width + '.webp') + ' ' + width + 'w';
        }).join(', ');
        img.sizes = '(max-width: 639px) 50vw, (max-width: 1023px) 33vw, (max-width: 1439px) 25vw, 20vw';
        var selectedWidth = availableWidths.indexOf(640) !== -1 ? 640 : availableWidths[availableWidths.length - 1];
        img.src = window.HshsStorage.publicUrl(processedBase + '-' + selectedWidth + '.webp');
      } else {
        img.src = photo.image || '';
      }
      function markImageLoaded() { card.classList.add('is-loaded'); card.classList.remove('is-loading'); card.removeAttribute('aria-busy'); }
      img.addEventListener('load', markImageLoaded, { once: true });
      var imageFailed = img.complete && img.naturalWidth === 0;
      if (img.complete && !imageFailed) markImageLoaded();
      img.addEventListener('error', function () {
        card.classList.add('is-error');
        card.classList.remove('is-loading');
        card.removeAttribute('aria-busy');
      }, { once: true });
      var cap = document.createElement('div');
      cap.className = 'photo-caption';
      var title = String(photo.title || '').trim();
      var author = photo.author || photo.username || photo.userName || '';
      var dateValue = photo.createdAt || photo.created_at;
      var dateLabel = dateValue ? (window.HshsMediaCards && window.HshsMediaCards.timeAgo
        ? window.HshsMediaCards.timeAgo(dateValue) : '') : '';
      var shortCaption = String(photo.description || photo.caption || '').trim();
      if (shortCaption.length > 90) shortCaption = shortCaption.slice(0, 87).trim() + '…';
      var statsParts = [];
      if (Number(photo.likes) > 0) statsParts.push('<span><svg aria-hidden="true"><use href="#i-heart"/></svg> ' + fmt(photo.likes) + '</span>');
      if (Number(photo.views) > 0) statsParts.push('<span><svg aria-hidden="true"><use href="#i-eye"/></svg> ' + fmt(photo.views) + '</span>');
      if (Number(photo.comments) > 0) statsParts.push('<span><svg aria-hidden="true"><use href="#i-message"/></svg><b data-count="comments">' + fmt(photo.comments) + '</b></span>');
      var stats = statsParts.length ? '<div class="media-stats">' + statsParts.join('') + '</div>' : '';
      cap.innerHTML = (title ? '<strong></strong>' : '') + (shortCaption ? '<span class="photo-short-caption"></span>' : '') + stats;
      if (title) cap.querySelector('strong').textContent = title;
      if (shortCaption) cap.querySelector('.photo-short-caption').textContent = shortCaption;
      card.appendChild(img);
      var like = document.createElement('button');
      like.type = 'button'; like.className = 'like-btn'; like.setAttribute('aria-label', 'Like photo');
      var liked = likedSet();
      var isLiked = liked.has(String(photo.id || ''));
      like.innerHTML = '<svg><use href="' + (isLiked ? '#i-heart-fill' : '#i-heart') + '"/></svg>';
      if (isLiked) like.classList.add('liked');
      like.addEventListener('click', async function (event) {
        event.stopPropagation();
        if (!photo.id || like.classList.contains('liked')) return;
        var sb = window.supabase;
        if (!sb || typeof sb.rpc !== 'function') return;
        like.disabled = true;
        like.classList.add('heart-pop');
        window.setTimeout(function () { like.classList.remove('heart-pop'); }, 450);
        try {
          var result = await sb.rpc('increment_photo_likes', { photo_id: photo.id });
          if (result && result.error) throw result.error;
          like.classList.add('liked');
          like.innerHTML = '<svg><use href="#i-heart-fill"/></svg>';
          photo.likes = (Number(photo.likes) || 0) + 1;
          var set = likedSet();
          set.add(String(photo.id));
          saveLiked(set);
          var statsEl = cap.querySelector('.media-stats');
          if (statsEl) {
            var parts = [];
            if (Number(photo.likes) > 0) parts.push('<span><svg aria-hidden="true"><use href="#i-heart"/></svg> ' + fmt(photo.likes) + '</span>');
            if (Number(photo.views) > 0) parts.push('<span><svg aria-hidden="true"><use href="#i-eye"/></svg> ' + fmt(photo.views) + '</span>');
            if (Number(photo.comments) > 0) parts.push('<span><svg aria-hidden="true"><use href="#i-message"/></svg><b data-count="comments">' + fmt(photo.comments) + '</b></span>');
            statsEl.innerHTML = parts.join('');
            if (!parts.length) statsEl.remove();
          }
        } catch (error) {
          console.warn('[HSHS] Could not save photo like:', error && error.message);
          like.setAttribute('aria-label', 'Could not save like. Try again.');
        } finally { like.disabled = false; }
      });
      card.appendChild(like);
      card.appendChild(cap);
      card.addEventListener('click', this.openModal.bind(this, photo));
      if (imageFailed) { card.classList.add('is-error'); card.classList.remove('is-loading'); card.removeAttribute('aria-busy'); }
      return card;
    }
    setupSearch() {
      var self = this;
      var input = document.getElementById('photoSearchInput');
      var clearBtn = document.getElementById('photoSearchClear');
      function syncClear() { if (clearBtn) clearBtn.hidden = !(input && input.value.trim()); }
      function go() { self.query = input ? input.value : ''; syncClear(); self.render(); }
      if (input && input.dataset.wired !== '1') {
        input.dataset.wired = '1';
        input.addEventListener('input', go);
      }
      if (clearBtn && clearBtn.dataset.wired !== '1') {
        clearBtn.dataset.wired = '1';
        clearBtn.addEventListener('click', function () {
          if (input) { input.value = ''; input.focus(); }
          go();
        });
      }
      syncClear();
    }
    setupModal() {
      var modal = document.getElementById('photoModal');
      var closeBtn = document.getElementById('modalClose');
      if (!modal || modal.dataset.wired === '1') return;
      modal.dataset.wired = '1';
      var self = this;
      function close() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
        if (self._lastFocus) self._lastFocus.focus();
      }
      if (closeBtn) closeBtn.addEventListener('click', close);
      modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
      document.addEventListener('keydown', function (e) {
        if (!modal.classList.contains('active')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') self.openModal(self.photos[(self._modalIndex - 1 + self.photos.length) % self.photos.length]);
        if (e.key === 'ArrowRight') self.openModal(self.photos[(self._modalIndex + 1) % self.photos.length]);
      });
    }
    openModal(photo) {
      var modal = document.getElementById('photoModal');
      if (!modal) return;
      this._lastFocus = document.activeElement;
      this._modalIndex = this.photos.indexOf(photo);
      var modalImage = document.getElementById('modalImage');
      var modalTitle = document.getElementById('modalTitle');
      var modalDescription = document.getElementById('modalDescription');
      if (modalImage) {
        modalImage.src = '';
        modalImage.src = photo.image || '';
        modalImage.alt = photo.altText || photo.title || '';
      }
      var reportButton = document.getElementById('photoReportBtn');
      var viewerUid = window.hshsAuthUser && window.hshsAuthUser.uid;
      if (reportButton) {
        reportButton.hidden = !(viewerUid && photo.id && photo.authorId && String(viewerUid) !== String(photo.authorId));
        reportButton.setAttribute('data-report-table', photo.table || 'photos');
        reportButton.setAttribute('data-report-id', String(photo.id || ''));
        reportButton.setAttribute('data-report-author', String(photo.authorId || ''));
      }
      if (modalTitle) {
        modalTitle.textContent = photo.title || '';
        modalTitle.hidden = !photo.title;
      }
      if (modalDescription) modalDescription.textContent = photo.description || '';
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
    }
    destroy() {}
  }

  function startPhotos() {
    var grid = document.getElementById('masonryGrid');
    if (!grid) return Promise.resolve();
    if (window.__hshsPhotosPage && window.__hshsPhotosPage.grid === grid) return window.__hshsPhotosPage.ready;
    try {
      if (window.__hshsPhotosPage && typeof window.__hshsPhotosPage.destroy === 'function') window.__hshsPhotosPage.destroy();
    } catch (e) {}
    window.__hshsPhotosPage = new PhotosPage();
    return window.__hshsPhotosPage.ready;
  }
  window.startPhotos = startPhotos;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPhotos);
  else startPhotos();
  document.addEventListener('hshs:page', startPhotos);
})();
