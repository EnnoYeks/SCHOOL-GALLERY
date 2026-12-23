/**
 * Sync the top bar account/profile icon beside notifications with the active user avatar.
 * Bottom bar now holds all app pages in a swipeable rail.
 */
(function () {
  if (window.__hshsNavAccountTab) return;
  window.__hshsNavAccountTab = true;

  function guestPic() {
    return 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<circle cx="32" cy="32" r="32" fill="#1e293b"/>' +
      '<circle cx="32" cy="24" r="10" fill="#e2e8f0"/>' +
      '<path d="M14 54c4-12 14-18 18-18s14 6 18 18" fill="#e2e8f0"/></svg>'
    );
  }

  function avatarUrl() {
    try {
      if (window.auth && window.auth.currentUser && !window.auth.currentUser.isAnonymous && window.auth.currentUser.photoURL) {
        return window.auth.currentUser.photoURL;
      }
    } catch (e) {}
    try {
      if (window.hshsAuthUser && !window.hshsAuthUser.isAnonymous && window.hshsAuthUser.photoURL) {
        return window.hshsAuthUser.photoURL;
      }
    } catch (e) {}
    try {
      if (window.profileManager && window.profileManager.getProfile) {
        var p = window.profileManager.getProfile() || {};
        if (p.profilePhoto || p.photoURL || p.avatar) return p.profilePhoto || p.photoURL || p.avatar;
      }
    } catch (e) {}
    return '';
  }

  function syncTopAccount() {
    var btn = document.querySelector('.navbar #topAccountBtn, .navbar a.profile-icon, .navbar .hshs-top-account');
    if (!btn) return;
    var pic = avatarUrl();
    if (!pic) return;
    if (btn.dataset.accountTabPic === pic) return;
    btn.dataset.accountTabPic = pic;
    btn.textContent = '';
    var img = document.createElement('img');
    img.src = pic;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', function () { img.src = guestPic(); }, { once: true });
    btn.appendChild(img);
  }

  function watch() {
    syncTopAccount();
    document.addEventListener('hshs:auth', syncTopAccount);
    document.addEventListener('hshs:profile', syncTopAccount);
    document.addEventListener('hshs:page', syncTopAccount);
    setTimeout(syncTopAccount, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, { once: true });
  else watch();
})();
