/* HSHS World · Admin workspace tabs + cool file drop zones */
(function () {
  'use strict';
  if (window.__hshsAdminWorkspace) return;
  window.__hshsAdminWorkspace = true;

  function enhanceFileInput(file, opts) {
    if (!file || file.dataset.coolZone === '1') return;
    file.dataset.coolZone = '1';
    var label = file.closest('label');
    if (!label) return;

    var zone = document.createElement('div');
    zone.className = 'admin-dropzone';
    zone.innerHTML =
      '<div class="admin-dropzone-inner">' +
      '<span class="admin-dropzone-ico" aria-hidden="true">' +
      '<i class="fas fa-cloud-arrow-up"></i></span>' +
      '<strong class="admin-dropzone-title">' + (opts.title || 'Drop media here') + '</strong>' +
      '<span class="admin-dropzone-sub">' + (opts.sub || 'or tap to browse · JPG, PNG, WebP, MP4, WebM') + '</span>' +
      '<span class="admin-dropzone-btn" type="button">Choose file</span>' +
      '</div>';

    // Hide native input visually but keep it usable
    file.classList.add('admin-file-native');
    label.classList.add('admin-file-label');
    // Rebuild label: keep text label above zone
    var fieldName = (label.childNodes[0] && label.childNodes[0].textContent || 'File').trim();
    if (fieldName && fieldName.length < 40) {
      var caption = document.createElement('span');
      caption.className = 'admin-file-caption';
      caption.textContent = fieldName;
      label.insertBefore(caption, file);
      // Remove raw text node if present
      Array.prototype.slice.call(label.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.textContent.trim()) n.textContent = '';
      });
    }
    label.insertBefore(zone, file);
    zone.appendChild(file);

    function openPicker() { try { file.click(); } catch (e) {} }
    zone.addEventListener('click', function (e) {
      if (e.target === file) return;
      e.preventDefault();
      openPicker();
    });

    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault(); e.stopPropagation();
        zone.classList.add('is-drag');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault(); e.stopPropagation();
        zone.classList.remove('is-drag');
      });
    });
    zone.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      try {
        var dt = new DataTransfer();
        dt.items.add(files[0]);
        file.files = dt.files;
        file.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (err) {
        openPicker();
      }
    });

    // Preview
    var preview = document.createElement('div');
    preview.className = 'admin-file-preview';
    preview.setAttribute('aria-live', 'polite');
    if (opts.previewId) preview.id = opts.previewId;
    label.insertAdjacentElement('afterend', preview);

    var objectUrl = '';
    function clearUrl() {
      if (objectUrl) { try { URL.revokeObjectURL(objectUrl); } catch (e) {} objectUrl = ''; }
    }
    file.addEventListener('change', function () {
      clearUrl();
      preview.replaceChildren();
      zone.classList.remove('is-filled');
      var f = file.files && file.files[0];
      if (!f) {
        zone.querySelector('.admin-dropzone-title').textContent = opts.title || 'Drop media here';
        zone.querySelector('.admin-dropzone-sub').textContent = opts.sub || 'or tap to browse · JPG, PNG, WebP, MP4, WebM';
        return;
      }
      zone.classList.add('is-filled');
      zone.querySelector('.admin-dropzone-title').textContent = f.name;
      zone.querySelector('.admin-dropzone-sub').textContent =
        (f.type || 'file') + ' · ' + (f.size / 1024 / 1024).toFixed(2) + ' MB';
      var meta = document.createElement('p');
      meta.className = 'admin-file-meta';
      meta.textContent = f.name + ' · ' + (f.size / 1024 / 1024).toFixed(2) + ' MB';
      preview.append(meta);
      if (f.type.indexOf('image/') === 0) {
        objectUrl = URL.createObjectURL(f);
        var img = document.createElement('img');
        img.src = objectUrl;
        img.alt = 'Selected upload preview';
        preview.append(img);
      } else if (f.type.indexOf('video/') === 0) {
        objectUrl = URL.createObjectURL(f);
        var video = document.createElement('video');
        video.src = objectUrl;
        video.controls = true;
        video.preload = 'metadata';
        preview.append(video);
      }
    });
    window.addEventListener('pagehide', clearUrl, { once: true });
  }

  function boot() {
    var p = document.getElementById('adminPanels');
    if (!window.adminDashboard || window.adminDashboard.isAdmin !== true) return false;
    if (!p || !document.getElementById('adminUploadForm')) return false;
    if (document.getElementById('adminNav')) {
      if (!document.getElementById('adminUploadPreview')) {
        enhanceFileInput(document.getElementById('upFile'), {
          previewId: 'adminFilePreview',
          title: 'Drop photo or video',
          sub: 'or tap to browse · JPG, PNG, WebP, MP4, WebM'
        });
      }
      enhanceFileInput(document.getElementById('upPoster'), {
        title: 'Drop a poster image',
        sub: 'optional · JPG, PNG, WebP'
      });
      return true;
    }
    if (p.querySelector('.admin-control-nav')) return false;

    var upload = document.getElementById('adminUploadForm').closest('section');
    var work = p.querySelector('.admin-work-grid');
    var featured = work && Array.from(work.children).find(function (x) { return x.querySelector('#recentItems'); });
    var events = work && Array.from(work.children).find(function (x) { return x.querySelector('#adminEventForm'); });
    var official = document.getElementById('officialList') && document.getElementById('officialList').closest('section');
    var library = document.getElementById('hshsMediaManager');
    var stats = p.querySelector('.admin-stat-grid');
    if (!upload || !featured || !events || !official || !library) return false;

    var nav = document.createElement('nav');
    nav.className = 'admin-control-nav';
    nav.setAttribute('aria-label', 'Admin workspaces');
    nav.innerHTML = [
      ['overview', '▦', 'Overview'],
      ['create', '＋', 'Create'],
      ['featured', '★', 'Featured'],
      ['events', '▦', 'Calendar'],
      ['library', '▧', 'Media library'],
      ['official', '✦', 'Official']
    ].map(function (row) {
      return '<button type="button" data-admin-tab="' + row[0] + '" aria-selected="false">' +
        '<span aria-hidden="true">' + row[1] + '</span>' + row[2] + '</button>';
    }).join('');
    p.insertBefore(nav, stats || upload);

    var list = [upload, featured, events, official, library];
    list.forEach(function (el, i) {
      el.setAttribute('data-admin-section', ['create', 'featured', 'events', 'official', 'library'][i]);
    });

    function select(id) {
      nav.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-selected', String(b.dataset.adminTab === id));
      });
      list.forEach(function (el) {
        el.hidden = id === 'overview'
          ? (el === upload || el === official || el === library)
          : el.dataset.adminSection !== id;
      });
      if (work) work.hidden = id !== 'overview' && id !== 'featured' && id !== 'events';
      if (id === 'featured') events.hidden = true;
      if (id === 'events') featured.hidden = true;
      if (id === 'overview') { featured.hidden = false; events.hidden = false; }
      p.dataset.workspace = id;
    }
    nav.addEventListener('click', function (e) {
      var b = e.target.closest('[data-admin-tab]');
      if (b) select(b.dataset.adminTab);
    });
    select('overview');

    enhanceFileInput(document.getElementById('upFile'), {
      previewId: 'adminFilePreview',
      title: 'Drop photo or video',
      sub: 'or tap to browse · JPG, PNG, WebP, MP4, WebM'
    });
    enhanceFileInput(document.getElementById('upPoster'), {
      title: 'Drop a poster image',
      sub: 'optional · JPG, PNG, WebP'
    });

    return true;
  }

  var n = 0;
  var timer = setInterval(function () {
    if (boot() || ++n > 80) clearInterval(timer);
  }, 100);
  document.addEventListener('hshs:page', boot);
})();
