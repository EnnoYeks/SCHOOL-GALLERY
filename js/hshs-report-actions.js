(function (global) {
  'use strict';
  if (global.HshsReport) return;

  var REASONS = [
    ['inappropriate', 'Inappropriate content'],
    ['bullying', 'Bullying or harassment'],
    ['private_info', 'Private information'],
    ['spam', 'Spam'],
    ['other', 'Something else']
  ];

  function ensureStyles() {
    if (document.getElementById('hshs-report-styles')) return;
    var style = document.createElement('style');
    style.id = 'hshs-report-styles';
    style.textContent = '.hshs-report-sheet{position:fixed;inset:0;z-index:140000;background:rgba(0,0,0,.76);backdrop-filter:blur(8px);display:grid;place-items:end center;padding:16px}.hshs-report-panel{width:min(100%,440px);box-sizing:border-box;padding:22px;border-radius:20px 20px 16px 16px;background:#101010;border:1px solid rgba(255,255,255,.12);color:#fff;display:flex;flex-direction:column;gap:12px}.hshs-report-panel h2{font-size:18px;margin:0}.hshs-report-panel p{margin:0;color:rgba(255,255,255,.62);font-size:13px}.hshs-report-panel select,.hshs-report-panel textarea{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:#181818;color:#fff;font:inherit}.hshs-report-actions{display:flex;gap:10px}.hshs-report-actions button{flex:1;min-height:44px;border:0;border-radius:999px;background:#7c3aed;color:#fff;font-weight:700}.hshs-report-actions button:first-child{background:rgba(255,255,255,.1)}.hshs-report-actions button:disabled{opacity:.5}.hshs-report-feedback{min-height:18px}.gallery-report-action,.photo-report-action,.video-report-action{border:1px solid rgba(255,255,255,.16);border-radius:999px;background:rgba(15,23,42,.88);color:#fff;padding:7px 11px;font-size:11px;font-weight:700;cursor:pointer}.gallery-report-action{margin-left:6px}.photo-card{position:relative}.photo-report-action{position:absolute;right:10px;top:10px;z-index:4}.vibe-feat,.vibe-row{position:relative}.video-report-action{position:absolute;right:14px;top:14px;z-index:5}.video-player-container .video-report-action{top:16px;right:60px}.home-feature-card{position:relative}.home-report-action{position:absolute;right:14px;bottom:14px;z-index:5;border:1px solid rgba(255,255,255,.16);border-radius:999px;background:rgba(15,23,42,.88);color:#fff;padding:7px 11px;font-size:11px;font-weight:700}.buzz-report{background:rgba(15,23,42,.82);border-radius:999px;padding:8px}';
    document.head.appendChild(style);
  }

  function close() {
    var old = document.getElementById('hshsReportSheet');
    if (old) old.remove();
  }

  function open(item) {
    item = item || {};
    var table = String(item.table || item.itemTable || '');
    var id = String(item.id || item.itemId || '');
    var uid = (global.hshsAuthUser && global.hshsAuthUser.uid) ||
      (global.auth && global.auth.currentUser && !global.auth.currentUser.isAnonymous && global.auth.currentUser.uid) || '';
    if (!uid) {
      if (global.Utils && Utils.showToast) Utils.showToast('Sign in to report content.', 'info');
      return false;
    }
    if (!['posts', 'photos', 'videos'].includes(table) || !id) return false;
    if (item.authorId && String(item.authorId) === String(uid)) return false;

    close();
    ensureStyles();
    var sheet = document.createElement('div');
    sheet.id = 'hshsReportSheet';
    sheet.className = 'hshs-report-sheet';
    var panel = document.createElement('section');
    panel.className = 'hshs-report-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Report content');
    var heading = document.createElement('h2');
    heading.textContent = 'Report this post';
    var intro = document.createElement('p');
    intro.textContent = 'Tell us what is wrong. Reports are private.';
    var select = document.createElement('select');
    select.setAttribute('aria-label', 'Reason for report');
    REASONS.forEach(function (entry) {
      var option = document.createElement('option');
      option.value = entry[0];
      option.textContent = entry[1];
      select.appendChild(option);
    });
    var note = document.createElement('textarea');
    note.maxLength = 300;
    note.rows = 3;
    note.placeholder = 'Add a note (optional)';
    note.setAttribute('aria-label', 'Additional details');
    var feedback = document.createElement('p');
    feedback.className = 'hshs-report-feedback';
    feedback.setAttribute('aria-live', 'polite');
    var actions = document.createElement('div');
    actions.className = 'hshs-report-actions';
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.onclick = close;
    var submit = document.createElement('button');
    submit.type = 'button';
    submit.textContent = 'Submit report';
    submit.onclick = async function () {
      if (!global.db || typeof global.db.createContentReport !== 'function') {
        feedback.textContent = 'Reporting is temporarily unavailable.';
        return;
      }
      submit.disabled = true;
      feedback.textContent = 'Sending…';
      try {
        var result = await global.db.createContentReport(table, id, select.value, note.value);
        if (result && result.duplicate) {
          feedback.textContent = 'You have already reported this post.';
          submit.textContent = 'Already sent';
          return;
        }
        feedback.textContent = 'Thanks, we will review this.';
        submit.textContent = 'Sent';
        setTimeout(close, 1300);
      } catch (error) {
        feedback.textContent = error && error.code === '23505'
          ? 'You have already reported this post.'
          : (error && error.message || 'Could not send your report. Try again.');
        submit.disabled = false;
      }
    };
    actions.appendChild(cancel);
    actions.appendChild(submit);
    panel.appendChild(heading);
    panel.appendChild(intro);
    panel.appendChild(select);
    panel.appendChild(note);
    panel.appendChild(feedback);
    panel.appendChild(actions);
    sheet.appendChild(panel);
    sheet.addEventListener('click', function (event) { if (event.target === sheet) close(); });
    document.body.appendChild(sheet);
    return true;
  }

  global.HshsReport = { open: open, close: close };
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-hshs-report]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    open({
      table: button.getAttribute('data-report-table'),
      id: button.getAttribute('data-report-id'),
      authorId: button.getAttribute('data-report-author')
    });
  }, true);
})(typeof window !== 'undefined' ? window : this);
