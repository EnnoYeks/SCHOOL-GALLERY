/**
 * Replace bottom "More" grip with account/profile icon.
 * Top navbar profile avatar is hidden via CSS on mobile.
 * Tapping still opens the More sheet (profile sits at top of that sheet).
 */
(function () {
  if (window.__hshsNavAccountTab) return;
  window.__hshsNavAccountTab = true;

  function guestPic() {
    return 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<circle cx="32" cy="32" r="32" fill="#1d4ed8"/>' +
      '<circle cx="32" cy="24" r="10" fill="white"/>' +
      '<path d="M14 54c4-12 14-18 18-18s14 6 18 18" fill="white"/></svg>'
    );
  }

  function avatarUrl() {
    try {
      if (window.auth && window.auth.currentUser) {
        var u = window.auth.currentUser;
        if (u.photoURL) return u.photoURL;
      }
    } catch (e) {}
    try {
      if (window.profileManager && window.profileManager.getProfile) {
        var p = window.profileManager.getProfile() || {};
        if (p.profilePhoto || p.photoURL || p.avatar) return p.profilePhoto || p.photoURL || p.avatar;
      }
    } catch (e) {}
    return guestPic();
  }

  function styleAccountTab(a) {
    if (!a) return;
    var pic = avatarUrl();
    // Already styled with this picture? Do nothing (this stops the loop).
    if (a.dataset.accountTab === '1' && a.dataset.accountPic === pic) return;
    a.dataset.accountTab = '1';
    a.dataset.accountPic = pic;
    a.setAttribute('aria-label', 'Account');
    a.setAttribute('title', 'Account');
    a.textContent = '';
    var wrap = document.createElement('span');
    wrap.className = 'tab-account-pic';
    wrap.setAttribute('aria-hidden', 'true');
    var img = document.createElement('img');
    img.src = pic;
    img.alt = '';
    wrap.appendChild(img);
    a.appendChild(wrap);
  }

  function ensureCss() {
    if (document.getElementById('hshs-account-tab-css')) return;
    var s = document.createElement('style');
    s.id = 'hshs-account-tab-css';
    s.textContent =
      '.mobile-tabbar a[data-tab="more"] .tab-account-pic{' +
      'display:grid;place-items:center;width:28px;height:28px;border-radius:50%;' +
      'overflow:hidden;border:1.5px solid rgba(255,255,255,.35);background:#1d4ed8}' +
      '.mobile-tabbar a[data-tab="more"] .tab-account-pic img{' +
      'width:100%;height:100%;object-fit:cover;display:block}' +
      '.mobile-tabbar a[data-tab="more"].active .tab-account-pic{' +
      'border-color:#7dd3fc;box-shadow:0 0 0 2px rgba(56,189,248,.25)}';
    document.head.appendChild(s);
  }

  function tick() {
    ensureCss();
    var more = document.querySelector('.mobile-tabbar a[data-tab="more"], .mobile-tabbar #openMoreSheet');
    if (more) styleAccountTab(more);
  }

  var queued = false;
  var obs = new MutationObserver(function () {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; tick(); }, 150);
  });
  function watch() {
    tick();
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, { once: true });
  else watch();
  document.addEventListener('hshs:auth', tick);
  document.addEventListener('hshs:profile', tick);
  setInterval(tick, 1500);
})();
