(function () {
  if (window.__hshsSharedHeader) return;
  window.__hshsSharedHeader = true;

  var GUEST_SVG = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<circle cx="32" cy="32" r="32" fill="#1e293b"/>' +
    '<circle cx="32" cy="24" r="10" fill="#e2e8f0"/>' +
    '<path d="M14 54c4-12 14-18 18-18s14 6 18 18" fill="#e2e8f0"/></svg>'
  );

  function signedIn() {
    try {
      if (window.HshsPeople && window.HshsPeople.me && window.HshsPeople.me()) return window.HshsPeople.me();
    } catch (e) {}
    try {
      if (window.hshsAuthUser && !window.hshsAuthUser.isAnonymous) return window.hshsAuthUser;
    } catch (e) {}
    try {
      if (window.auth && window.auth.currentUser && !window.auth.currentUser.isAnonymous) return window.auth.currentUser;
    } catch (e) {}
    try {
      var p = JSON.parse(localStorage.getItem('userProfile') || 'null');
      if (p && p.uid && (p.email || p.fullName || p.username)) return p;
    } catch (e) {}
    return null;
  }

  function avatarFor(who) {
    if (!who) return '';
    try {
      if (window.profileManager && window.profileManager.getProfile) {
        var pm = window.profileManager.getProfile() || {};
        if (pm.profilePhoto || pm.photoURL || pm.avatar) return pm.profilePhoto || pm.photoURL || pm.avatar;
      }
    } catch (e) {}
    return who.photoURL || who.avatar || who.profilePhoto || '';
  }

  function stripSettings() {
    document.querySelectorAll('.navbar .hshs-settings-btn, .navbar #hshsSettingsBtn, .navbar #themeToggle, .navbar .theme-toggle, .navbar a[title="Settings"], .navbar a[aria-label="Settings"]').forEach(function (el) {
      el.remove();
    });
  }

  function ensureTopAccount() {
    var nav = document.querySelector('.navbar');
    if (!nav) return;
    var actions = nav.querySelector('.nav-actions, .hshs-top-actions');
    if (!actions) {
      var container = nav.querySelector('.navbar-container') || nav;
      actions = document.createElement('div');
      actions.className = 'nav-actions';
      container.appendChild(actions);
    }

    var acct = actions.querySelector('#topAccountBtn, a.profile-icon, .hshs-top-account');
    if (!acct) {
      acct = document.createElement('a');
      acct.id = 'topAccountBtn';
      acct.href = '/profile';
      acct.className = 'profile-icon hshs-top-account';
      acct.setAttribute('aria-label', 'Account');
      acct.setAttribute('title', 'Account');
    } else {
      acct.classList.add('profile-icon', 'hshs-top-account');
      if (acct.tagName === 'A' && !acct.getAttribute('href')) acct.setAttribute('href', '/profile');
      if (!acct.getAttribute('aria-label')) acct.setAttribute('aria-label', 'Account');
      if (!acct.getAttribute('title')) acct.setAttribute('title', 'Account');
    }

    var notif = actions.querySelector('.notification-icon');
    if (notif && notif.nextSibling !== acct) {
      actions.insertBefore(acct, notif.nextSibling);
    } else if (!acct.parentNode) {
      actions.appendChild(acct);
    }

    var who = signedIn();
    var photo = avatarFor(who);
    var label = who ? (who.name || who.fullName || who.displayName || who.username || 'Account') : 'Account';
    var key = (photo || '') + '|' + (who ? label.charAt(0).toUpperCase() : 'guest');
    if (acct.dataset.topAcctKey === key) return;
    acct.dataset.topAcctKey = key;
    acct.setAttribute('aria-label', who ? 'Account: ' + label : 'Account');
    acct.setAttribute('title', who ? label : 'Account');
    acct.textContent = '';

    if (photo && !/placeholder/i.test(photo)) {
      var img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', function () {
        img.src = GUEST_SVG;
      }, { once: true });
      acct.appendChild(img);
    } else if (who && label) {
      var init = document.createElement('span');
      init.className = 'hshs-top-account-initial';
      init.setAttribute('aria-hidden', 'true');
      init.textContent = String(label).trim().charAt(0).toUpperCase() || 'A';
      acct.appendChild(init);
    } else {
      var icon = document.createElement('i');
      icon.className = 'fas fa-user';
      icon.setAttribute('aria-hidden', 'true');
      acct.appendChild(icon);
    }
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
    var photo = avatarFor(who);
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
    ensureTopAccount();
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
