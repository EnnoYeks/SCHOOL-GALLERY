(function () {
  if (window.__hshsSharedHeader) return;
  window.__hshsSharedHeader = true;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function signedIn() {
    try {
      if (window.HshsPeople && window.HshsPeople.me && window.HshsPeople.me()) return window.HshsPeople.me();
    } catch (e) {}
    try {
      if (window.hshsAuthUser && !window.hshsAuthUser.isAnonymous) return window.hshsAuthUser;
    } catch (e) {}
    try {
      var p = JSON.parse(localStorage.getItem('userProfile') || 'null');
      if (p && p.uid && (p.email || p.fullName || p.username)) return p;
    } catch (e) {}
    return null;
  }

  function stripSettings() {
    document.querySelectorAll('.navbar .hshs-settings-btn, .navbar #hshsSettingsBtn, .navbar #themeToggle, .navbar .theme-toggle, .navbar a[title="Settings"], .navbar a[aria-label="Settings"]').forEach(function (el) {
      el.remove();
    });
  }

  function paintChip() {
    var chip = document.getElementById('hshsSessionChip');
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip);
  }

  function paintMoreCard() {
    var name = document.getElementById('morePageName');
    if (!name) return;
    var who = signedIn();
    var emailEl = document.getElementById('morePageEmail');
    var roleEl = document.getElementById('morePageRole');
    var pic = document.getElementById('morePagePic');
    var badge = document.getElementById('morePageStatus');
    var card = document.getElementById('morePageMe');
    if (!who) return;
    var label = who.name || who.fullName || who.displayName || who.username || 'HSHS Student';
    var email = who.email || (who.username ? '@' + String(who.username).replace(/^@/, '') : 'Signed in');
    var role = who.role || 'Student';
    if (who.classYear) role += ' · ' + who.classYear;
    name.textContent = label;
    if (emailEl) emailEl.textContent = email;
    if (roleEl) roleEl.textContent = role;
    var photo = who.photoURL || who.avatar || who.profilePhoto || '';
    if (!photo) {
      photo = '';
    }
    if (pic) {
      pic.textContent = '';
      if (photo) {
        var img = document.createElement('img');
        img.src = photo;
        img.alt = '';
        pic.appendChild(img);
      } else {
        var initial = document.createElement('b');
        initial.textContent = String(label).charAt(0).toUpperCase();
        pic.appendChild(initial);
      }
    }
    if (badge) {
      badge.className = 'hshs-session-badge is-in';
      badge.textContent = '';
    }
    if (card) card.classList.add('is-signed-in');
  }

  function boot() {
    try { if (window.HshsShell && window.HshsShell.ensureShell) window.HshsShell.ensureShell(); } catch (e) {}
    document.body.classList.add('has-mobile-shell');
    var navs = document.querySelectorAll('.navbar');
    for (var i = 1; i < navs.length; i++) navs[i].remove();
    stripSettings();
    paintChip();
    paintMoreCard();
  }

  document.addEventListener('hshs:auth', boot);
  document.addEventListener('hshs:profile', boot);
  document.addEventListener('hshs:foundation-ready', boot);
  document.addEventListener('hshs:page', boot);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 250);
  setTimeout(boot, 900);
})();
