(function (g) {
  'use strict';
  if (g.__hshsSpotlightAdmin) return;
  g.__hshsSpotlightAdmin = true;
  var CATS = ['academics','sports','arts','leadership','community','events'];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>'"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]; }); };
  function user() { return g.hshsAuthUser || null; }
  async function request(method, body, query) {
    var u = user(); if (!u || !u.getIdToken) throw new Error('Admin session unavailable. Sign in again.');
    var token = await u.getIdToken();
    var response = await fetch('/api/admin/spotlight' + (query || ''), { method: method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    var data = response.status === 204 ? null : await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data && data.error || 'Spotlight request failed.');
    return data;
  }
  function panel() {
    var host = $('adminSpotlightMount') || $('adminPanels'); if (!host || $('adminSpotlightPanel')) return;
    var section = document.createElement('section'); section.className = 'admin-panel'; section.id = 'adminSpotlightPanel';
    section.style.marginTop = '18px';
    section.innerHTML = '<div class="admin-panel-head"><div><p class="admin-eyebrow">SPOTLIGHT</p><h2>Hall of Fame & nominations</h2><p class="admin-muted">Publish recognitions, review student nominations and set the anniversary countdown.</p></div><button type="button" class="admin-btn admin-btn-quiet" id="spAdminRefresh">Refresh</button></div>' +
      '<div class="sp-admin-grid"><section><h3>Hall of Fame editor</h3><form id="spAdminPersonForm" class="sp-admin-form"><input type="hidden" name="id"><label>Name<input name="name" maxlength="80" required></label><label>Title<input name="title" maxlength="100" required placeholder="e.g. National Science Award"></label><label>Category<select name="category">' + CATS.map(function (c) { return '<option value="' + c + '">' + c.charAt(0).toUpperCase() + c.slice(1) + '</option>'; }).join('') + '</select></label><label>Portrait image URL<input name="portrait_url" maxlength="500" placeholder="Approved HSHS R2 image URL"></label><label>Short editorial note<textarea name="editorial" maxlength="500" rows="2" placeholder="A short profile introduction"></textarea></label><label>Full achievement / story<textarea name="achievement" maxlength="1000" rows="3"></textarea></label><label>Display order<input name="position" type="number" min="0" max="9999" value="0"></label><label class="sp-admin-check"><input name="published" type="checkbox"> Publish on Spotlight</label><div class="sp-admin-actions"><button class="admin-btn admin-btn-primary" type="submit">Save recognition</button><button class="admin-btn admin-btn-quiet" type="button" id="spAdminClear">Clear form</button></div></form><div id="spAdminHallList" class="sp-admin-list"></div></section>' +
      '<section><h3>Student nominations</h3><p class="admin-muted">Submissions remain private until reviewed. Approval does not publish a Hall of Fame card automatically.</p><div id="spAdminNomList" class="sp-admin-list"></div><hr><h3>Anniversary countdown</h3><form id="spAdminAnniversary" class="sp-admin-form"><label>Countdown title<input name="title" maxlength="100" required placeholder="HSHS Anniversary"></label><label>Date<input name="date" type="date" required></label><label>Description<textarea name="description" maxlength="300" rows="2"></textarea></label><label class="sp-admin-check"><input name="enabled" type="checkbox"> Show countdown on Spotlight</label><button class="admin-btn admin-btn-primary" type="submit">Save countdown</button></form></section></div><p id="spAdminStatus" class="admin-feedback" role="status"></p>';
    host.appendChild(section);
    var style = document.createElement('style'); style.textContent = '.sp-admin-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.sp-admin-grid h3{margin:12px 0}.sp-admin-form{display:grid;gap:9px}.sp-admin-form label{display:grid;gap:5px;font-size:.78rem;font-weight:700;color:#cbd5e1}.sp-admin-form input,.sp-admin-form select,.sp-admin-form textarea{width:100%;box-sizing:border-box;padding:10px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:#081a40;color:#fff}.sp-admin-form .sp-admin-check{display:flex;align-items:center;gap:8px}.sp-admin-form .sp-admin-check input{width:auto}.sp-admin-actions{display:flex;gap:8px;flex-wrap:wrap}.sp-admin-list{display:grid;gap:8px;margin-top:12px}.sp-admin-row{padding:11px;border-radius:13px;background:rgba(255,255,255,.045);display:flex;align-items:center;gap:8px;flex-wrap:wrap}.sp-admin-row>div{flex:1;min-width:130px}.sp-admin-row small{display:block;color:#94a3b8}.sp-admin-row button{font-size:.72rem}.sp-admin-empty{padding:14px;color:#94a3b8;background:rgba(255,255,255,.03);border-radius:12px}.sp-admin-grid hr{border:0;border-top:1px solid rgba(255,255,255,.1);margin:18px 0}@media(max-width:760px){.sp-admin-grid{grid-template-columns:1fr}}';
    document.head.appendChild(style);
    section.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sp-action]'); if (!b) return;
      var action = b.dataset.spAction, id = b.dataset.id;
      if (action === 'edit') fillPerson(state.hall.find(function (x) { return String(x.id) === id; }));
      if (action === 'delete') {
        var doDel = function () { request('DELETE', null, '?id=' + encodeURIComponent(id)).then(load).catch(showError); };
        if (g.HshsAdminUI && g.HshsAdminUI.confirm) g.HshsAdminUI.confirm('Remove this Hall of Fame entry?', 'Remove').then(function (ok) { if (ok) doDel(); });
      }
      if (action === 'approve' || action === 'reject') request('PATCH', { id: id, status: action === 'approve' ? 'approved' : 'rejected' }).then(load).catch(showError);
      if (action === 'pending') request('PATCH', { id: id, status: 'pending' }).then(load).catch(showError);
    });
    $('spAdminRefresh').onclick = load;
    $('spAdminClear').onclick = function () { $('spAdminPersonForm').reset(); $('spAdminPersonForm').elements.id.value = ''; };
    $('spAdminPersonForm').onsubmit = async function (e) {
      e.preventDefault(); var form = e.currentTarget, d = Object.fromEntries(new FormData(form).entries());
      d.published = form.elements.published.checked; d.position = Number(d.position || 0);
      try { await request('PUT', d); form.reset(); form.elements.id.value = ''; status('Recognition saved.'); await load(); } catch (err) { showError(err); }
    };
    $('spAdminAnniversary').onsubmit = async function (e) {
      e.preventDefault(); var form = e.currentTarget, d = Object.fromEntries(new FormData(form).entries()); d.type = 'anniversary'; d.enabled = form.elements.enabled.checked;
      try { await request('PATCH', d); status('Anniversary countdown saved.'); } catch (err) { showError(err); }
    };
    load();
  }
  var state = { hall: [] };
  function status(msg) { var el = $('spAdminStatus'); if (el) el.textContent = msg; }
  function showError(err) { status(err && err.message || 'Could not complete that action.'); }
  function fillPerson(p) {
    if (!p) return; var f = $('spAdminPersonForm'); if (!f) return;
    ['id','name','title','category','portrait_url','editorial','achievement','position'].forEach(function (k) { if (f.elements[k]) f.elements[k].value = p[k] == null ? '' : p[k]; });
    f.elements.published.checked = p.published === true; f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function load() {
    try {
      var data = await request('GET'); state.hall = data.hall || [];
      $('spAdminHallList').innerHTML = state.hall.length ? state.hall.map(function (p) { return '<article class="sp-admin-row"><div><strong>' + esc(p.name) + '</strong><small>' + esc(p.title) + ' · ' + (p.published ? 'Published' : 'Draft') + '</small></div><button type="button" class="admin-btn admin-btn-quiet" data-sp-action="edit" data-id="' + esc(p.id) + '">Edit</button><button type="button" class="admin-btn admin-btn-quiet" data-sp-action="delete" data-id="' + esc(p.id) + '">Remove</button></article>'; }).join('') : '<div class="sp-admin-empty">No Hall of Fame entries yet.</div>';
      $('spAdminNomList').innerHTML = data.nominations && data.nominations.length ? data.nominations.map(function (n) { return '<article class="sp-admin-row"><div><strong>' + esc(n.nominee_name) + '</strong><small>' + esc(n.category) + ' · ' + esc(n.status) + '</small><small>' + esc(n.achievement) + '</small></div>' + (n.status !== 'approved' ? '<button type="button" class="admin-btn admin-btn-primary" data-sp-action="approve" data-id="' + esc(n.id) + '">Approve</button>' : '') + (n.status !== 'rejected' ? '<button type="button" class="admin-btn admin-btn-quiet" data-sp-action="reject" data-id="' + esc(n.id) + '">Reject</button>' : '<button type="button" class="admin-btn admin-btn-quiet" data-sp-action="pending" data-id="' + esc(n.id) + '">Reopen</button>') + '</article>'; }).join('') : '<div class="sp-admin-empty">No nominations received yet.</div>';
      var a = data.anniversary || {}, form = $('spAdminAnniversary');
      form.elements.title.value = a.title || ''; form.elements.date.value = a.date || ''; form.elements.description.value = a.description || ''; form.elements.enabled.checked = a.enabled === true;
    } catch (err) { showError(err); }
  }
  function start() {
    if (!g.adminDashboard || !g.adminDashboard.isAdmin) return false;
    panel(); return !!$('adminSpotlightPanel');
  }
  var waits = 0;
  function wait() {
    if (start()) return;
    if (waits++ < 80) g.setTimeout(wait, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wait); else wait();
  document.addEventListener('hshs:auth', function () { waits = 0; if (g.adminDashboard && g.adminDashboard.isAdmin) wait(); });
})(window);
