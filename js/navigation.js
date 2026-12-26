// ============================================
// NAVIGATION & UI INTERACTIONS
// ============================================

var HSHS_ASSET_VER = '261203ui2';
window.__hshsAssetVer = HSHS_ASSET_VER;

(function () {
  var r = document.documentElement;
  var probe = document.createElement('div');
  var ok = ('backdropFilter' in probe.style) || ('webkitBackdropFilter' in probe.style);
  if (!ok) r.classList.add('hshs-no-backdrop');
  var mem = navigator.deviceMemory;
  var cores = navigator.hardwareConcurrency;
  if ((typeof mem === 'number' && mem <= 2) || (mem == null && typeof cores === 'number' && cores <= 2)) r.classList.add('hshs-no-backdrop');
})();

class Navigation {
    constructor() { this.init(); }
    init() {
        this.setupDropdowns();
        this.setupMobileMenu();
        this.setupScrollEffects();
    }
    setupDropdowns() {
        if (this._dropdownDelegationBound) return;
        this._dropdownDelegationBound = true;
        document.addEventListener('click', (e) => {
            const notification = e.target.closest('.notification-icon');
            const profile = e.target.closest('.profile-icon');
            const notificationDropdown = document.getElementById('notificationDropdown');
            const profileDropdown = document.getElementById('profileDropdown');
            if (notification && !window.matchMedia('(max-width: 1024px)').matches) {
                e.stopPropagation();
                if (notificationDropdown) notificationDropdown.classList.toggle('active');
                if (profileDropdown) profileDropdown.classList.remove('active');
                return;
            }
            if (profile && !window.matchMedia('(max-width: 1024px)').matches) {
                e.stopPropagation();
                if (profileDropdown) profileDropdown.classList.toggle('active');
                if (notificationDropdown) notificationDropdown.classList.remove('active');
                return;
            }
            if (notificationDropdown) notificationDropdown.classList.remove('active');
            if (profileDropdown) profileDropdown.classList.remove('active');
        });
    }
    setupMobileMenu() {
        if (this._mobileMenuDelegationBound) return;
        this._mobileMenuDelegationBound = true;
        document.addEventListener('click', (e) => {
            const toggle = e.target.closest('#mobileMenuToggle');
            if (!toggle) return;
            const links = document.querySelector('.nav-links');
            if (!links) return;
            links.classList.toggle('mobile-visible');
            toggle.classList.toggle('active');
            toggle.setAttribute('aria-expanded', links.classList.contains('mobile-visible') ? 'true' : 'false');
        });
    }
    setupScrollEffects() {
        let ticking = false;
        window.addEventListener('scroll', function () {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(function () {
                const navbar = document.querySelector('.navbar');
                if (navbar) navbar.classList.toggle('scrolled', window.pageYOffset > 100);
                ticking = false;
            });
        }, { passive: true });
    }
}
const navigation = new Navigation();

function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    const selectedTab = document.getElementById(tabName + 'Tab');
    if (selectedTab) selectedTab.classList.add('active');
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });
});

(function recoverStaleBoot() {
    function reveal() {
        var root = document.documentElement;
        root.classList.remove('hshs-booting');
        root.classList.add('hshs-ready');
        var boot = document.getElementById('hshs-boot');
        if (boot && boot.parentNode) boot.remove();
        var cover = document.getElementById('hshs-tt-overlay');
        if (cover && cover.parentNode) cover.parentNode.removeChild(cover);
    }
    window.addEventListener('pageshow', function (e) {
        if (e.persisted) reveal();
    });
    // Do not unregister service workers or clear Cache Storage on every page load.
    // The stale-boot recovery above only needs to handle the page lifecycle.
})();

(function loadHshsMobileShell() {
    if (!document.getElementById('hshs-boot-critical')) {
        var st = document.createElement('style');
        st.id = 'hshs-boot-critical';
        st.textContent = 'html,body{background:#071433}#hshs-page,.mobile-tabbar,.navbar{opacity:1;visibility:visible}';
        document.documentElement.classList.add('hshs-ready');
        document.documentElement.classList.remove('hshs-booting');
        var mobile = window.matchMedia('(max-width: 1024px)').matches;
        document.documentElement.classList.toggle('hshs-device-mobile', mobile);
        document.documentElement.classList.toggle('hshs-device-desktop', !mobile);
        document.head.appendChild(st);
    }
    var current = document.currentScript && document.currentScript.src;
    if (!current) {
        var list = document.querySelectorAll('script[src*="navigation.js"]');
        for (var i = 0; i < list.length; i++) {
            if (list[i].src.indexOf('mobile-navigation') === -1) current = list[i].src;
        }
    }
    if (!current) return;
    function bust(url) {
        return url.replace(/(\?.*)?$/, '') + '?v=' + HSHS_ASSET_VER;
    }
    function add(id, file) {
        if (document.getElementById(id)) return;
        var s = document.createElement('script');
        s.id = id;
        s.async = false;
        var pinned = { 'hshs-upload.js': '261203up1', 'hshs-auth-bridge.js': '261203up1', 'hshs-school.js': '261203up1', 'core/paint.js': '261225sw4', 'hshs-account.js': '261225sw4', 'mobile-shell.js': '261225sw4', 'hshs-swipe.js': '261225sw4', 'page-swipe.js': '261225sw4' };
        s.src = current.replace(/navigation\.js(\?.*)?$/, file).replace(/(\?.*)?$/, '?v=' + (pinned[file] || HSHS_ASSET_VER));
        document.head.appendChild(s);
    }
    function addCss(id, file) {
        if (document.getElementById(id)) return;
        var link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        var cssPinned = { 'page-swipe.css': '261225sw4' };
        var raw = current.replace(/js\/navigation\.js(\?.*)?$/, 'css/' + file);
        link.href = cssPinned[file] ? raw.replace(/(\?.*)?$/, '?v=' + cssPinned[file]) : bust(raw);
        document.head.appendChild(link);
    }
    add('hshs-glass-capability-js', 'core/glass-capability.js');
    addCss('hshs-boot-css', 'hshs-boot.css');
    addCss('hshs-no-flicker-css', 'hshs-no-flicker.css');
    addCss('hshs-tt-css', 'hshs-tt.css');
    addCss('hshs-social-css', 'hshs-social.css');
    addCss('hshs-social-loop-css', 'hshs-social-loop.css');
    addCss('hshs-social-actions-css', 'hshs-social-actions.css');
    addCss('hshs-engage-css', 'hshs-engage.css');
    addCss('hshs-motion-css', 'gallery-transitions.css');
    addCss('hshs-page-swipe-css', 'page-swipe.css');
    addCss('hshs-chat-spring-css', 'hshs-chat-spring.css');
    addCss('hshs-account-css', 'hshs-account.css');
    addCss('hshs-settings-css', 'hshs-settings.css');
    addCss('hshs-school-css', 'hshs-school.css');
    addCss('hshs-desktop-css', 'hshs-desktop.css');
    addCss('hshs-desktop-upload-css', 'hshs-desktop-upload.css');
    addCss('hshs-topbar-css', 'hshs-topbar.css');
    addCss('hshs-official-css', 'hshs-official.css');
    addCss('hshs-glass-css', 'hshs-glass.css');
    addCss('hshs-desktop-flex-css', 'hshs-desktop-flex.css');
    addCss('hshs-chrome-css', 'hshs-chrome.css');
    addCss('hshs-system-css', 'hshs-system.css');
    addCss('hshs-stable-css', 'hshs-stable.css');
    add('hshs-paint-js', 'core/paint.js');
    add('hshs-lock-js', 'hshs-lock.js');
    add('hshs-tt-js', 'hshs-tt.js');
    add('hshs-boot-js', 'hshs-boot.js');
    add('hshs-perf-js', 'hshs-perf.js');
    add('hshs-store-bridge-js', 'hshs-store-bridge.js');
    add('hshs-store-js', 'hshs-store.js');
    add('hshs-local-social-js', 'hshs-local-social.js');
    add('hshs-people-js', 'hshs-people.js');
    add('hshs-social-js', 'hshs-social.js');
    add('hshs-comments-js', 'hshs-comments.js');
    add('hshs-social-actions-js', 'hshs-social-actions.js');
    add('hshs-report-actions-js', 'hshs-report-actions.js');
    add('hshs-notify-js', 'hshs-notify.js');
    add('hshs-mobile-shell-js', 'mobile-shell.js');
    add('hshs-upload-js', 'hshs-upload.js');
    add('hshs-upload-context-js', 'hshs-upload-context.js');
    add('hshs-search-btn-js', 'mobile-search-btn.js');
    add('hshs-brand-js', 'hshs-brand.js');
    add('hshs-spring-js', 'hshs-spring.js');
    add('hshs-motion-js', 'hshs-motion.js');
    add('hshs-gallery-transitions-js', 'gallery-transitions.js');
    add('hshs-swipe-js', 'hshs-swipe.js');
    add('hshs-page-swipe-js', 'page-swipe.js');
    add('hshs-chat-spring-js', 'hshs-chat-spring.js');
    add('hshs-account-js', 'hshs-account.js');
    add('hshs-auth-bridge-js', 'hshs-auth-bridge.js');
    add('hshs-analytics-js', 'hshs-analytics.js');
    add('hshs-analytics-hooks-js', 'hshs-analytics-hooks.js');
    add('hshs-profile-edit-link-js', 'hshs-profile-edit-link.js');
    add('hshs-settings-js', 'hshs-settings.js');
    add('hshs-school-js', 'hshs-school.js');
    add('hshs-desktop-js', 'hshs-desktop.js');
    add('hshs-desktop-upload-js', 'hshs-desktop-upload.js');
    add('hshs-topbar-js', 'hshs-topbar.js');
    add('hshs-chrome-js', 'hshs-chrome.js');
    add('hshs-stable-js', 'hshs-stable.js');
    add('hshs-final-guard-js', 'hshs-final-guard.js');
})();

(function forceAuthHardNav() {
  function fileOf(url) {
    try {
      var u = new URL(url, location.href);
      return (u.pathname.split('/').pop() || '').toLowerCase().replace(/\.html$/, '');
    } catch (e) {
      return String(url || '').toLowerCase();
    }
  }
  function isAuth(url) {
    var f = fileOf(url);
    return f === 'login' || f === 'edit-profile';
  }
  function dest(url) {
    var f = fileOf(url) === 'edit-profile' ? 'edit-profile' : 'login';
    var q = '';
    try { q = new URL(url, location.href).search || ''; } catch (e) {}
    return (window.HshsPaths ? HshsPaths.href(f) : ('/' + f + '/')) + q;
  }
  function go(url) {
    location.assign(dest(url || 'login.html'));
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!isAuth(href)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    go(href);
  }, true);
  function wrap() {
    if (!window.__hshsNavigate || window.__hshsNavigate.__authHard) return;
    var orig = window.__hshsNavigate;
    function wrapped(url, fromHistory) {
      if (isAuth(url)) {
        go(url);
        return;
      }
      return orig(url, fromHistory);
    }
    wrapped.__authHard = true;
    window.__hshsNavigate = wrapped;
  }
  wrap();
  var n = 0;
  var iv = setInterval(function () {
    wrap();
    if (++n > 40) clearInterval(iv);
  }, 250);
  function recover() {
    if (!isAuth(location.href)) return;
    if (document.body && document.body.classList.contains('hshs-auth-body') && document.getElementById('hshsAuthRoot')) return;
    location.replace(dest(location.href));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', recover);
  else recover();
})();
