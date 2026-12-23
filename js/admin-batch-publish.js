(function () {
  'use strict';
  if (window.__hshsAdminBatch) return;
  window.__hshsAdminBatch = true;

  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const queue = [];
  let busy = false;

  function setMessage(message, isError) {
    const node = document.getElementById('adminBatchMessage');
    if (!node) return;
    node.textContent = message;
    node.classList.toggle('is-error', !!isError);
  }

  function renderQueue() {
    const list = document.getElementById('adminBatchFiles');
    const publish = document.getElementById('adminBatchPublish');
    if (!list || !publish) return;
    list.innerHTML = queue.length ? queue.map((item, index) =>
      '<li><span>' + escapeHtml(item.file.name) + '</span><small>' + escapeHtml(item.status) + (item.error ? ' — ' + escapeHtml(item.error) : '') + '</small><button type="button" data-remove="' + index + '" ' + (busy ? 'disabled' : '') + ' aria-label="Remove ' + escapeHtml(item.file.name) + '">×</button></li>'
    ).join('') : '<li class="empty">Choose up to 30 photos for this event.</li>';
    publish.disabled = busy || !queue.length || queue.every(item => item.status === 'Published');
  }

  async function loadEvents() {
    const select = document.getElementById('adminBatchEvent');
    if (!select || !window.supabase) return;
    try {
      const { data, error } = await window.supabase.from('events').select('id,title,date').order('date', { ascending: false }).limit(100);
      if (error) throw error;
      select.innerHTML = '<option value="">Choose event…</option>' + (data || []).map(event =>
        '<option value="' + escapeHtml(event.id) + '">' + escapeHtml(event.title) + (event.date ? ' · ' + escapeHtml(event.date) : '') + '</option>'
      ).join('');
    } catch (error) {
      setMessage('Could not load events: ' + (error.message || 'try again'), true);
    }
  }

  async function publishBatch() {
    if (busy) return;
    const eventId = document.getElementById('adminBatchEvent').value;
    const files = queue.filter(item => item.status !== 'Published');
    if (!eventId) return setMessage('Choose an event before publishing.', true);
    if (!files.length) return setMessage('Choose photos first.', true);
    if (queue.length > 30) return setMessage('Maximum 30 photos per batch.', true);
    if (files.some(item => !/^image\/(jpeg|png|webp)$/i.test(item.file.type) || item.file.size > 10 * 1024 * 1024)) {
      return setMessage('Use JPG, PNG or WebP images up to 10 MB each.', true);
    }
    if (!window.adminApi || !window.HshsStorage || typeof window.adminApi.createContent !== 'function') {
      return setMessage('Admin upload services are unavailable.', true);
    }

    busy = true;
    renderQueue();
    const caption = document.getElementById('adminBatchCaption').value.trim();
    const category = document.getElementById('adminBatchCategory').value;
    const classTag = document.getElementById('adminBatchClass').value;
    const featured = document.getElementById('adminBatchFeatured').checked;
    let completed = 0;
    let failures = 0;

    for (const item of files) {
      try {
        item.status = 'Uploading';
        item.error = '';
        renderQueue();
        if (!item.upload) item.upload = await window.HshsStorage.uploadAdmin(item.file);
        if (!item.upload || !item.upload.url || !item.upload.key) throw new Error('Upload response was incomplete.');
        item.status = 'Saving';
        renderQueue();
        const saved = await window.adminApi.createContent({
          target: 'posts', title: item.file.name.replace(/\.[^.]+$/, '').slice(0, 200) || 'Event photo',
          description: caption, category, class_tag: classTag, image_url: item.upload.url,
          thumbnail_url: item.upload.url, media_key: item.upload.key, type: 'photo',
          status: 'published', feature: featured, event_id: eventId
        });
        if (!saved || !saved.id) throw new Error('Worker did not confirm the saved post.');
        item.status = 'Published';
        completed++;
      } catch (error) {
        item.status = 'Failed';
        item.error = error.message || 'Upload failed';
        failures++;
      }
      renderQueue();
      setMessage('Published ' + completed + ' of ' + files.length + (failures ? ' · ' + failures + ' failed' : ''), !!failures);
    }

    busy = false;
    renderQueue();
    setMessage(failures ? 'Retry to continue the failed photos.' : 'Batch published successfully.', !!failures);
    const refresh = document.getElementById('adminRefresh');
    if (refresh) refresh.click();
  }

  function mount() {
    const mountHost = document.getElementById('adminBatchMount');
    const host = mountHost || document.getElementById('adminPanels');
    if (!host || document.getElementById('adminBatchPanel')) return;
    const panel = document.createElement('section');
    panel.id = 'adminBatchPanel';
    panel.className = 'admin-panel admin-batch-panel';
    panel.innerHTML = '<div class="admin-panel-head"><div><p class="admin-eyebrow">EVENT PUBLISHING</p><h2>Batch publish</h2><p class="admin-muted">Publish up to 30 photos into one event album.</p></div></div>' +
      '<div class="admin-batch-grid"><label>Event<select id="adminBatchEvent"><option value="">Loading events…</option></select></label>' +
      '<label>Shared caption<textarea id="adminBatchCaption" rows="3" maxlength="2000"></textarea></label>' +
      '<div class="admin-form-row"><label>Category<select id="adminBatchCategory"><option>events</option><option>sports</option><option>academics</option><option>arts</option><option>clubs</option><option>campus</option></select></label>' +
      '<label>Class<select id="adminBatchClass"><option>Campus</option><option>S1</option><option>S2</option><option>S3</option><option>S4</option><option>S5</option><option>S6</option></select></label></div>' +
      '<label class="admin-batch-check"><input id="adminBatchFeatured" type="checkbox"> Feature on Home</label>' +
      '<label>Photos<input id="adminBatchPicker" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>' +
      '<ul id="adminBatchFiles" class="admin-batch-list"></ul><button id="adminBatchPublish" type="button" class="admin-btn admin-btn-primary" disabled>Publish batch</button>' +
      '<p id="adminBatchMessage" class="admin-feedback" role="status" aria-live="polite"></p></div>';
    const style = document.createElement('style');
    style.textContent = '.admin-batch-panel{margin:18px 0}.admin-batch-grid{display:grid;gap:12px}.admin-batch-grid>label{display:grid;gap:7px;color:#a9bad5;font-size:.8rem;font-weight:800}.admin-batch-grid input:not([type=checkbox]),.admin-batch-grid textarea,.admin-batch-grid select{width:100%;min-width:0;padding:11px 12px;border:1px solid rgba(148,163,184,.2);border-radius:12px;background:#091832;color:#edf4ff;font:inherit;box-sizing:border-box}.admin-batch-check{display:flex!important;align-items:center;gap:9px}.admin-batch-list{display:grid;gap:8px;list-style:none;padding:0;margin:0}.admin-batch-list li{display:flex;align-items:center;gap:10px;padding:9px;border:1px solid rgba(148,163,184,.12);border-radius:12px}.admin-batch-list li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.admin-batch-list li small{color:#9aacc9}.admin-batch-list li button{border:0;border-radius:8px;background:rgba(255,255,255,.08);color:#fff;padding:6px 10px}.admin-batch-list .empty{justify-content:center;color:#8297b8}.admin-batch-panel .admin-form-row{grid-template-columns:1fr 1fr}@media(max-width:600px){.admin-batch-panel .admin-form-row{grid-template-columns:1fr}}';
    document.head.appendChild(style);
    if (mountHost) mountHost.appendChild(panel); else host.insertBefore(panel, host.firstChild);
    panel.addEventListener('change', event => {
      if (event.target.id !== 'adminBatchPicker') return;
      for (const file of Array.from(event.target.files || [])) {
        if (queue.length >= 30) break;
        if (!queue.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) queue.push({ file, status: 'Queued', upload: null, error: '' });
      }
      event.target.value = '';
      renderQueue();
    });
    panel.addEventListener('click', event => {
      const remove = event.target.closest('[data-remove]');
      if (remove && !busy) { queue.splice(Number(remove.dataset.remove), 1); renderQueue(); }
      if (event.target.id === 'adminBatchPublish') publishBatch();
    });
    loadEvents();
  }

  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
  mount();
})();
