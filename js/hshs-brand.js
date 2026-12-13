(function () {
    if (window.__hshsBrand) return;
    window.__hshsBrand = true;
    var APP = 'HSHS World';
    var BADGE = 'https://hawthorne-scribner.ac.ug/wp-content/uploads/2024/12/Hawthorne-Scribner-Badge-png-768x771.png';

    function dressThemeCss() {
        if (document.getElementById('hshs-theme-css')) return;
        var guess = Array.from(document.querySelectorAll('script[src]'))
            .map(function (s) { return s.getAttribute('src') || ''; })
            .find(function (s) { return s.indexOf('navigation.js') !== -1 && s.indexOf('mobile-navigation') === -1; });
        var href = guess
            ? guess.replace(/js\/navigation\.js.*$/, 'css/hshs-theme.css')
            : ('/css/hshs-theme.css');
        var link = document.createElement('link');
        link.id = 'hshs-theme-css';
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
    }
    function dressFavicon() {
        if (document.getElementById('hshs-icon-icon')) return;
        [{ rel: 'icon', type: 'image/png', href: BADGE }, { rel: 'apple-touch-icon', href: BADGE }].forEach(function (item) {
            var id = 'hshs-icon-' + item.rel.replace(/\s+/g, '-');
            var el = document.getElementById(id);
            if (!el) { el = document.createElement('link'); el.id = id; document.head.appendChild(el); }
            el.rel = item.rel;
            if (item.type) el.type = item.type;
            el.href = item.href;
        });
    }
    function sizeBadge(logo) {
        var mark = logo.querySelector('.brand-mark');
        var img = logo.querySelector('.brand-mark img');
        if (mark) {
            mark.style.width = '44px';
            mark.style.height = '44px';
            mark.style.flex = '0 0 44px';
            mark.style.display = 'block';
            mark.style.position = 'relative';
            mark.style.overflow = 'hidden';
            mark.style.border = '0';
            mark.style.outline = '0';
            mark.style.boxShadow = 'none';
            mark.style.borderRadius = '50%';
            mark.style.background = '#101827';
        }
        if (img) {
            img.width = 44;
            img.height = 44;
            img.decoding = 'async';
            img.loading = 'eager';
            img.style.width = '54px';
            img.style.height = '54px';
            img.style.maxWidth = 'none';
            img.style.objectFit = 'cover';
            img.style.display = 'block';
            img.style.margin = '-5px';
            img.style.filter = 'grayscale(1) brightness(.78) contrast(1.12)';
            img.style.border = '0';
            img.style.outline = '0';
            img.style.boxShadow = 'none';
        }
    }
    function dressLogo() {
        var logo = document.querySelector('.logo');
        if (!logo) return;
        var copyHtml = '<strong>HSHS World</strong><small>Campus social</small>';
        if (!logo.querySelector('.brand-copy')) {
            var mark = document.createElement('span');
            mark.className = 'brand-mark';
            mark.innerHTML = '<img src="' + BADGE + '" alt="Hawthorne Scribner High School logo" width="44" height="44" decoding="async">';
            var copy = document.createElement('span');
            copy.className = 'brand-copy';
            copy.innerHTML = copyHtml;
            logo.innerHTML = '';
            logo.appendChild(mark);
            logo.appendChild(copy);
        } else {
            var c = logo.querySelector('.brand-copy');
            if (c) c.innerHTML = copyHtml;
            var existingMark = logo.querySelector('.brand-mark');
            if (existingMark && !existingMark.querySelector('img')) {
                existingMark.innerHTML = '<img src="' + BADGE + '" alt="Hawthorne Scribner High School logo" width="44" height="44" decoding="async">';
            }
        }
        sizeBadge(logo);
        logo.setAttribute('title', APP);
    }
    function dressTopBar() {
        var nav = document.querySelector('.navbar-container');
        if (!nav) return;
        nav.classList.add('hshs-topbar');
        var actions = nav.querySelector('.nav-actions');
        if (actions) actions.classList.add('hshs-top-actions');
        var bar = document.querySelector('.navbar');
        if (bar) bar.classList.add('hshs-flat-top');
    }
    function dressProfile() {
        return;
    }
    function start() {
        dressThemeCss();
        dressFavicon();
        dressLogo();
        dressTopBar();
        dressProfile();
        if (!/HSHS World/i.test(document.title || '')) document.title = 'HSHS World';
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    document.addEventListener('hshs:page', start);
    var tries = 0;
    var iv = setInterval(function () {
        if (!document.querySelector('.logo .brand-mark img')) start();
        tries += 1;
        if (document.querySelector('.logo .brand-mark img') || tries > 40) clearInterval(iv);
    }, 200);
    if (typeof MutationObserver !== 'undefined') {
        var mo = new MutationObserver(function () {
            if (!document.querySelector('.logo .brand-mark img')) start();
        });
        function watch() {
            if (document.body && !document.body.__hshsBrandWatch) {
                document.body.__hshsBrandWatch = true;
                mo.observe(document.body, { childList: true, subtree: true });
            }
        }
        watch();
        document.addEventListener('DOMContentLoaded', watch);
    }
})();
