// HSHS World — Admin control room (bootstrap restore)
// Loads the last full implementation from git history and applies lock-message patches.
(function () {
  'use strict';
  if (window.__hshsAdminBootstrapping) return;
  window.__hshsAdminBootstrapping = true;

  var HIST = 'https://raw.githubusercontent.com/EnnoYeks/SCHOOL-GALLERY/bbc30eb103ef/js/admin.js';
  var s = document.createElement('script');
  s.src = HIST + '?v=restore1';
  s.async = false;
  s.onload = function () {
    try {
      if (window.adminDashboard && window.AdminDashboard) {
        var proto = window.AdminDashboard.prototype;
        proto.waitForAdminApi = function () {
          return new Promise(function (resolve) {
            var started = Date.now();
            (function check() {
              if (window.adminApi && typeof window.adminApi.me === 'function') return resolve(true);
              if (window.__hshsAdminApiLoadError) return resolve(false);
              if (Date.now() - started >= 8000) return resolve(false);
              setTimeout(check, 50);
            })();
          });
        };
      }
    } catch (e) { console.warn('[HSHS admin] post-restore patch', e); }
  };
  s.onerror = function () {
    console.error('[HSHS admin] Failed to load historical admin.js from', HIST);
    var lock = document.getElementById('adminLock');
    var panels = document.getElementById('adminPanels');
    if (panels) panels.style.display = 'none';
    if (lock) {
      lock.style.display = 'grid';
      lock.innerHTML = '<div class="admin-lock-card"><div class="admin-lock-icon"><i class="fa-solid fa-lock"></i></div><h1>Control room restore failed</h1><p class="admin-muted">Could not load the full admin UI from repository history. Redeploy js/admin.js from commit bbc30eb103ef with the 401/403 lock patches.</p></div>';
    }
  };
  document.head.appendChild(s);
})();
