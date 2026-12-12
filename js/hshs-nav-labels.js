/* HSHS World — bottom nav labels (Material 3)
 * Runs after mobile-shell.js builds the bar and adds 1-word labels under icons.
 */
(function () {
  if (window.__hshsNavLabels) return;
  window.__hshsNavLabels = true;

  var LABELS = {
    home: 'Home',
    buzz: 'Vibe',
    gallery: 'Gallery',
    more: 'Profile',
    upload: 'Post'
  };

  function addLabels() {
    var bar = document.querySelector('.mobile-tabbar');
    if (!bar || bar.dataset.labels === '1') return;
    bar.querySelectorAll('a, button').forEach(function (el) {
      var tab = el.getAttribute('data-tab') || '';
      var label = LABELS[tab];
      if (!label || el.querySelector('.tab-label')) return;
      var span = document.createElement('span');
      span.className = 'tab-label';
      span.textContent = label;
      span.style.cssText = 'display:block;font-size:11px;line-height:1.1;margin-top:2px;font-weight:500;letter-spacing:.01em';
      el.appendChild(span);
    });
    bar.dataset.labels = '1';
  }

  function boot() {
    addLabels();
    var mo = new MutationObserver(addLabels);
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
