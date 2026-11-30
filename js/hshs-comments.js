(function (global) {
  'use strict';
  if (global.HshsComments) return;

  var ALLOWED = ['posts', 'photos', 'videos'];
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  var refreshes = new Map();
  var activeKeyHandler = null;

  function api() { return global.db || null; }
  function validCollection(value) {
    value = String(value || '').toLowerCase();
    if (value === 'post') value = 'posts';
    if (value === 'photo') value = 'photos';
    if (value === 'video') value = 'videos';
    return ALLOWED.indexOf(value) >= 0 ? value : null;
  }
  function resolveTarget(card, post) {
    if (!card) return null;
    post = post || {};
    var collection = validCollection(
      card.getAttribute('data-comment-collection') ||
      card.getAttribute('data-table') ||
      card.getAttribute('data-media-table') ||
      post._table || post.table ||
      (post.type === 'video' || card.classList.contains('vibe-feat') ||
       card.classList.contains('vibe-row') || card.classList.contains('buzz-card') ||
       card.querySelector('video') ? 'videos' :
       card.classList.contains('photo-card') || card.hasAttribute('data-photo-id') ? 'photos' : 'posts')
    );
    var typedId = collection === 'photos' ? card.getAttribute('data-photo-id') :
      collection === 'videos' ? (card.getAttribute('data-video-id') || card.getAttribute('data-buzz-id')) :
      card.getAttribute('data-post-id');
    var id = card.getAttribute('data-comment-id') || typedId ||
      card.getAttribute('data-post-id') ||
      card.getAttribute('data-photo-id') ||
      card.getAttribute('data-video-id') ||
      card.getAttribute('data-buzz-id') ||
      card.getAttribute('data-id') || post.id || '';
    id = String(id).trim();
    return collection && UUID.test(id) ? { collection: collection, id: id } : null;
  }
  function cardsIn(root) {
    var scope = root || document;
    var selector = '[data-post-id],[data-photo-id],[data-video-id],[data-buzz-id],[data-id]';
    var cards = [];
    if (scope.nodeType === 1 && scope.matches && scope.matches(selector)) cards.push(scope);
    if (scope.querySelectorAll) cards = cards.concat(Array.from(scope.querySelectorAll(selector)));
    return cards;
  }
  function paintCount(card, count) {
    if (!card) return;
    var nodes = card.querySelectorAll(
      '.comment-action .action-count, [data-action="comment"] .count, ' +
      '[data-buzz-action="comments"] span, [data-count="comments"], [data-comment-count]'
    );
    var value = String(Number(count || 0));
    nodes.forEach(function (node) {
      if (node.textContent !== value) node.textContent = value;
    });
    if (card.getAttribute('data-comments') !== value) card.setAttribute('data-comments', value);
  }
  function refresh(root) {
    var database = api();
    if (!database || typeof database.getCommentCounts !== 'function') return Promise.resolve();
    var cards = cardsIn(root);
    var groups = new Map();
    cards.forEach(function (card) {
      var target = resolveTarget(card);
      if (!target) return;
      var group = groups.get(target.collection) || new Map();
      group.set(target.id, group.get(target.id) || []);
      group.get(target.id).push(card);
      groups.set(target.collection, group);
    });
    var jobs = [];
    groups.forEach(function (items, collection) {
      var ids = Array.from(items.keys());
      var key = collection + ':' + ids.sort().join(',');
      if (refreshes.has(key)) { jobs.push(refreshes.get(key)); return; }
      var job = database.getCommentCounts(collection, ids).then(function (counts) {
        items.forEach(function (matchingCards, id) {
          matchingCards.forEach(function (card) { paintCount(card, counts[id] || 0); });
        });
      }).catch(function (error) {
        console.warn('[HSHS Comments] Count refresh failed:', error && error.message);
      }).finally(function () { refreshes.delete(key); });
      refreshes.set(key, job);
      jobs.push(job);
    });
    return Promise.all(jobs);
  }
  function textNode(tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = String(value);
    return node;
  }
  function renderRows(list, rows, uid, collection, onDelete) {
    list.replaceChildren();
    if (!rows.length) {
      list.appendChild(textNode('p', 'hshs-comment-empty', 'No comments yet. Be the first to start the conversation.'));
      return;
    }
    rows.forEach(function (comment) {
      var row = textNode('article', 'hshs-comment-row');
      var avatar;
      if (comment.author_avatar && /^https:\/\//i.test(comment.author_avatar)) {
        avatar = document.createElement('img');
        avatar.className = 'hshs-comment-avatar';
        avatar.src = comment.author_avatar;
        avatar.alt = '';
        avatar.loading = 'lazy';
        avatar.referrerPolicy = 'no-referrer';
      } else {
        avatar = textNode('span', 'hshs-comment-avatar', String(comment.author || 'H').trim().charAt(0).toUpperCase());
      }
      var body = textNode('div', 'hshs-comment-copy');
      var meta = textNode('div', 'hshs-comment-meta');
      var author = textNode('strong', '', comment.author || 'HSHS Student');
      var username = comment.author_username ? textNode('span', 'hshs-comment-username', '@' + comment.author_username) : null;
      var time = textNode('time', '', '');
      var date = new Date(comment.created_at);
      time.textContent = Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
      if (comment.created_at) time.dateTime = comment.created_at;
      if (username) meta.append(author, username, time); else meta.append(author, time);
      body.append(meta, textNode('p', '', comment.text || ''));
      row.append(avatar, body);
      if (uid && String(comment.author_id || '') === String(uid)) {
        var remove = textNode('button', 'hshs-comment-delete', 'Delete');
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Delete your comment');
        remove.addEventListener('click', function () { onDelete(comment, remove); });
        row.appendChild(remove);
      }
      list.appendChild(row);
    });
  }
  function close() {
    var sheet = document.getElementById('hshsCommentSheet');
    if (activeKeyHandler) document.removeEventListener('keydown', activeKeyHandler);
    activeKeyHandler = null;
    if (sheet) sheet.remove();
  }
  async function open(collection, itemId, card) {
    var table = validCollection(collection);
    var id = String(itemId || '').trim();
    var database = api();
    if (!table || !UUID.test(id)) {
      notify('Comments are available for published posts, photos and videos.');
      return;
    }
    if (!database || typeof database.getComments !== 'function' || typeof database.addComment !== 'function') {
      notify('Comments are temporarily unavailable. Please try again.');
      return;
    }
    close();

    var sheet = textNode('section', 'hshs-comment-sheet');
    sheet.id = 'hshsCommentSheet';
    sheet.setAttribute('role', 'presentation');
    var backdrop = textNode('div', 'hshs-comment-backdrop');
    backdrop.setAttribute('data-close', '1');
    var panel = textNode('div', 'hshs-comment-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Comments');
    var head = textNode('div', 'hshs-comment-head');
    head.appendChild(textNode('strong', '', 'Comments'));
    var closeButton = textNode('button', '', '×');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', 'Close comments');
    head.appendChild(closeButton);
    var list = textNode('div', 'hshs-comment-list');
    list.setAttribute('aria-live', 'polite');
    list.appendChild(textNode('p', 'hshs-comment-empty', 'Loading comments…'));
    var error = textNode('p', 'hshs-comment-error', '');
    error.hidden = true;
    var form = document.createElement('form');
    form.className = 'hshs-comment-form';
    var input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 240;
    input.autocomplete = 'off';
    input.placeholder = 'Write a comment…';
    input.setAttribute('aria-label', 'Write a comment');
    input.required = true;
    var submit = textNode('button', '', 'Post');
    submit.type = 'submit';
    form.append(input, submit);
    panel.append(head, list, error, form);
    sheet.append(backdrop, panel);
    document.body.appendChild(sheet);
    requestAnimationFrame(function () { sheet.classList.add('open'); });
    backdrop.addEventListener('click', close);
    closeButton.addEventListener('click', close);
    activeKeyHandler = function (event) { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', activeKeyHandler);
    var busy = false;
    var currentRows = [];
    var currentUid = await database.getAuthenticatedUid().catch(function () { return null; });
    if (!document.getElementById('hshsCommentSheet')) return;
    if (!currentUid) {
      input.disabled = true;
      input.placeholder = 'Sign in to join the conversation';
      submit.disabled = true;
      var gate = textNode('p', 'hshs-comment-gate', 'Sign in to post a comment.');
      var link = textNode('a', '', 'Sign in');
      link.href = '/login/?next=' + encodeURIComponent(global.location.pathname + global.location.search);
      gate.append(' ', link);
      form.before(gate);
    }

    async function load() {
      list.replaceChildren(textNode('p', 'hshs-comment-empty', 'Loading comments…'));
      error.hidden = true;
      try {
        currentRows = await database.getComments(table, id);
        if (!document.getElementById('hshsCommentSheet')) return;
        renderRows(list, currentRows, currentUid, table, removeComment);
        await refresh(document);
        return currentRows;
      } catch (err) {
        list.replaceChildren();
        var message = textNode('p', 'hshs-comment-empty', 'Comments could not be loaded.');
        var retry = textNode('button', 'hshs-comment-retry', 'Try again');
        retry.type = 'button';
        retry.addEventListener('click', load);
        list.append(message, retry);
        error.textContent = err && err.message ? err.message : 'Check your connection and try again.';
        error.hidden = false;
        return null;
      }
    }
    async function loadCount() {
      try {
        var counts = await database.getCommentCounts(table, [id]);
        paintCount(card, counts[id] || 0);
      } catch (err) {
        console.warn('[HSHS Comments] Could not refresh count:', err && err.message);
      }
    }
    async function removeComment(comment, button) {
      if (busy) return;
      busy = true;
      button.disabled = true;
      try {
        var result = await database.deleteComment(table, comment.id);
        if (!result || !result.ok || !result.deleted) throw new Error((result && result.error) || 'You can only delete your own comments.');
        currentRows = currentRows.filter(function (row) { return String(row.id) !== String(comment.id); });
        renderRows(list, currentRows, currentUid, table, removeComment);
        await loadCount();
        await refresh(document);
      } catch (err) {
        error.textContent = err && err.message ? err.message : 'Could not delete comment.';
        error.hidden = false;
        button.disabled = false;
      } finally { busy = false; }
    }
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (busy || !currentUid) return;
      var draft = input.value.trim();
      if (!draft) { error.textContent = 'Write a comment first.'; error.hidden = false; return; }
      if (draft.length > 240) { error.textContent = 'Comments must be 240 characters or fewer.'; error.hidden = false; return; }
      busy = true;
      submit.disabled = true;
      error.hidden = true;
      try {
        var result = await database.addComment(table, id, draft);
        if (!result || !result.ok) throw new Error((result && result.error) || 'Could not post comment.');
        input.value = '';
        currentRows.push(result.comment);
        renderRows(list, currentRows, currentUid, table, removeComment);
        await loadCount();
        await refresh(document);
      } catch (err) {
        error.textContent = err && err.message ? err.message : 'Comment could not be posted. Your draft is still here.';
        error.hidden = false;
      } finally {
        busy = false;
        submit.disabled = !currentUid;
      }
    });
    await load();
    if (currentUid) input.focus();
  }
  function notify(message) {
    if (global.Utils && typeof global.Utils.showToast === 'function') global.Utils.showToast(message, 'info');
    else if (global.console) console.info('[HSHS Comments]', message);
  }

  global.HshsComments = {
    resolveTarget: resolveTarget,
    open: open,
    close: close,
    refresh: refresh
  };
})(typeof window !== 'undefined' ? window : this);
