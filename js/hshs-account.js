(function () {
    if (window.__hshsAccount) return;
    window.__hshsAccount = true;

    var BADGE = 'https://hawthorne-scribner.ac.ug/wp-content/uploads/2024/12/Hawthorne-Scribner-Badge-png-768x771.png';
    var HERO_KEY = 'hshsHeroSlides';
    var DEFAULT_HERO = [BADGE];

    function fileName() {
        if (window.HshsPaths) {
            var key = HshsPaths.key();
            return key === 'home' ? 'index.html' : key + '.html';
        }
        return (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    }
    function inSub() {
        return false;
    }
    function sub(name) {
        var hash = '';
        var raw = String(name || '');
        var hi = raw.indexOf('#');
        if (hi !== -1) { hash = raw.slice(hi); raw = raw.slice(0, hi); }
        var path = window.HshsPaths ? HshsPaths.href(raw) : ('/' + raw.replace(/\.html$/, '') + '/');
        return path + hash;
    }
    function store() { return window.HshsStore; }
    function escapeHtml(s) {
        return String(s || '').replace(/[&<>"']/g, function (ch) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
        });
    }
    function ago(ts) {
        var d = Date.now() - Number(ts || Date.now());
        if (d < 60000) return 'Just now';
        if (d < 3600000) return Math.floor(d / 60000) + ' min ago';
        if (d < 86400000) return Math.floor(d / 3600000) + ' hr ago';
        if (d < 172800000) return 'Yesterday';
        return Math.floor(d / 86400000) + ' days ago';
    }
    function guestPic() {
        return 'data:image/svg+xml,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
            '<circle cx="32" cy="32" r="32" fill="#7038A5"/>' +
            '<circle cx="32" cy="24" r="10" fill="white"/>' +
            '<path d="M14 54c4-12 14-18 18-18s14 6 18 18" fill="white"/>' +
            '</svg>'
        );
    }
    function me() {
        var user = window.hshsAuthUser && !window.hshsAuthUser.isAnonymous ? window.hshsAuthUser : null;
        var p = window.hshsProfile || {};
        if (user && (!p.uid || p.uid !== user.uid)) {
            try {
                var cached = JSON.parse(localStorage.getItem('userProfile') || 'null');
                if (cached && cached.uid === user.uid) p = cached;
            } catch (e) {}
        }
        return {
            name: user ? (p.fullName || p.name || user.displayName || 'HSHS Student') : 'Guest student',
            email: user ? (user.email || p.email || '') : '',
            role: user ? (p.role || 'HSHS Student') : 'Guest',
            photo: user ? (p.photoURL || p.avatar || user.photoURL || guestPic()) : guestPic()
        };
    }
    function allMedia() {
        var db = window.db;
        if (!db || !db.getPosts || !db.getPhotos || !db.getVideos) return Promise.resolve([]);
        return Promise.all([db.getPosts(100, 0), db.getPhotos(100, 0), db.getVideos(100, 0)])
            .then(function (rows) { return rows.flat(); });
    }
    function toggleSave(postId) {
        if (!window.db || !window.db.toggleSave) return Promise.resolve({ ok: false, error: 'Save service is unavailable.' });
        return window.db.toggleSave(postId);
    }
    function postCard(p, extra) {
        return (
            '<article class="hshs-post-card">' +
            '<div class="who">' + escapeHtml(p.author || 'HSHS World') + '</div>' +
            '<div class="meta">' + escapeHtml(extra || p.category || 'Post') + ' · ' + ago(p.createdAt) + '</div>' +
            '<p>' + escapeHtml(p.title || '') + (p.description ? ' — ' + escapeHtml(p.description) : '') + '</p>' +
            (p.image || p.imageUrl ? '<img class="hshs-post-media" src="' + escapeHtml(p.image || p.imageUrl) + '" alt="">' : '') +
            '</article>'
        );
    }
    function emptyBox(title, copy) {
        return '<div class="hshs-empty"><div style="font-size:28px">☆</div><h4>' + escapeHtml(title) + '</h4><p>' + escapeHtml(copy) + '</p></div>';
    }
    function fillMorePage() {
        var info = me();
        var name = document.getElementById('morePageName');
        var email = document.getElementById('morePageEmail');
        var role = document.getElementById('morePageRole');
        var pic = document.getElementById('morePagePic');
        if (name) name.textContent = info.name;
        if (email) email.textContent = info.email;
        if (role) role.textContent = info.role;
        if (pic) pic.src = info.photo || guestPic();
        buildMoreMenu();
    }
    function menuItem(href, icon, title, copy) {
        return '<a class="hshs-menu-item" href="' + href + '"><i class="fas ' + icon + '"></i><span><b>' + title + '</b><small>' + copy + '</small></span><i class="fas fa-chevron-right"></i></a>';
    }
    function buildMoreMenu() {
        var box = document.getElementById('hshsMoreMenu');
        if (!box) return;
        var html = '';
        html += '<p class="hshs-menu-kicker">You</p>';
        html += menuItem(sub('profile.html'), 'fa-user', 'Profile', 'View and edit your profile');
        html += menuItem(sub('chat.html'), 'fa-envelope', 'Messages', 'Chats with friends and clubs');
        html += menuItem(sub('notifications.html'), 'fa-bell', 'Notifications', 'Alerts, mentions and school updates');
        html += menuItem(sub('saved.html'), 'fa-star', 'Saved', 'Saved and interacted posts');
        html += '<p class="hshs-menu-kicker">Campus</p>';
        html += menuItem(sub('gallery.html'), 'fa-image', 'Gallery', 'All photos and videos');
        html += menuItem(sub('photos.html'), 'fa-camera', 'Photos', 'School photo albums');
        html += menuItem(sub('videos.html'), 'fa-play', 'Buzz', 'Long school videos');
        html += menuItem(sub('buzz.html'), 'fa-bolt', 'Vibe', 'Short campus clips');
        html += '<p class="hshs-menu-kicker">Discover</p>';
        html += menuItem(sub('trending.html'), 'fa-fire', 'Trending', 'What the school is talking about');
        html += menuItem(sub('spotlight.html'), 'fa-trophy', 'Spotlight', 'Featured students and moments');
        html += menuItem(sub('polls.html'), 'fa-square-poll-vertical', 'Polls', 'Vote on school questions');
        html += menuItem(sub('memories.html'), 'fa-clock-rotate-left', 'Memories', 'Past events and school history');
        html += '<p class="hshs-menu-kicker">Account</p>';
        html += menuItem(sub('settings.html'), 'fa-gear', 'Settings', 'Theme, account and preferences');
        html += menuItem(sub('settings.html') + '#privacy', 'fa-shield-halved', 'Privacy', 'Privacy settings and controls');
        html += menuItem(sub('about.html'), 'fa-graduation-cap', 'About', 'About HSHS World');
        html += menuItem(sub('contact.html'), 'fa-circle-question', 'Help & Support', 'Get help and contact support');
        try {
            if (localStorage.getItem('adminToken')) {
                html += menuItem(sub('admin.html'), 'fa-user-shield', 'Staff desk', 'Admin tools');
            }
        } catch (e) {}
        box.innerHTML = html;
    }
    function renderSaved() {
        var box = document.getElementById('hshsSavedList');
        if (!box) return;
        if (!window.db || !window.db.listSaved) {
            box.innerHTML = emptyBox('Sign in to view saved posts', 'Your saved posts are linked to your HSHS account.');
            return;
        }
        Promise.all([window.db.listSaved(), allMedia()]).then(function (results) {
            var ids = results[0] || [];
            var posts = results[1] || [];
            var selected = posts.filter(function (p) { return ids.indexOf(p.id) !== -1; });
            box.innerHTML = selected.length
                ? selected.map(function (p) { return postCard(p, 'Saved'); }).join('')
                : emptyBox('No saved posts yet', 'Save a school post and it will land here.');
        }).catch(function () {
            box.innerHTML = emptyBox('Could not load saved posts', 'Please try again in a moment.');
        });
    }
    function renderInteracted() {
        var box = document.getElementById('hshsInteractedList');
        if (!box) return;
        if (!window.db || !window.db.listLikes) {
            box.innerHTML = emptyBox('Sign in to view your activity', 'Your likes are linked to your HSHS account.');
            return;
        }
        Promise.all([window.db.listLikes(), allMedia()]).then(function (results) {
            var ids = results[0] || [];
            var posts = (results[1] || []).filter(function (p) { return ids.indexOf(p.id) !== -1; });
            box.innerHTML = posts.length
                ? posts.map(function (p) { return postCard(p, 'Liked'); }).join('')
                : emptyBox('No interactions yet', 'Posts you like will appear here.');
        }).catch(function () {
            box.innerHTML = emptyBox('Could not load activity', 'Please try again in a moment.');
        });
    }
    function notifIcon(type) {
        if (type === 'friend_request' || type === 'friend_accept') return 'fa-user-group';
        if (type === 'comment' || type === 'mentions') return 'fa-comment';
        if (type === 'like') return 'fa-heart';
        return 'fa-bell';
    }
    function renderNotifs(filter) {
        var box = document.getElementById('hshsNotifList');
        if (!box) return;
        var s = store();
        var list = s && s.listNotifications ? s.listNotifications(40) : [];
        if (filter === 'mentions') list = list.filter(function (n) { return /mention|comment/i.test(n.type || ''); });
        if (filter === 'school') list = list.filter(function (n) { return /school|event|featured|poll/i.test((n.type || '') + ' ' + (n.title || '')); });
        if (!list.length) {
            box.innerHTML = emptyBox('No notifications', 'School alerts and replies will show here.');
            return;
        }
        box.innerHTML = list.map(function (n) {
            return (
                '<article class="hshs-notif-card' + (n.read ? '' : ' unread') + '" data-nid="' + escapeHtml(n.id) + '">' +
                '<div class="hshs-notif-ico"><i class="fas ' + notifIcon(n.type) + '"></i></div>' +
                '<div><p><b>' + escapeHtml(n.title || 'Update') + '</b><br>' + escapeHtml(n.message || '') + '</p>' +
                '<time>' + ago(n.createdAt) + '</time></div></article>'
            );
        }).join('');
        box.querySelectorAll('[data-nid]').forEach(function (el) {
            el.addEventListener('click', function () {
                if (s && s.markNotificationRead) s.markNotificationRead(el.getAttribute('data-nid'));
                el.classList.remove('unread');
                syncBadge();
            });
        });
    }
    function syncBadge() {
        var s = store();
        var n = s && s.unreadNotifications ? s.unreadNotifications() : 0;
        document.querySelectorAll('#notificationBadge').forEach(function (badge) {
            badge.textContent = n;
            badge.style.display = n > 0 ? 'flex' : 'none';
        });
    }
    function wireSavedTabs() {
        document.querySelectorAll('[data-saved-tab]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('[data-saved-tab]').forEach(function (b) { b.classList.remove('on'); });
                btn.classList.add('on');
                var saved = document.getElementById('hshsSavedList');
                var inter = document.getElementById('hshsInteractedList');
                if (saved) saved.hidden = btn.getAttribute('data-saved-tab') !== 'saved';
                if (inter) inter.hidden = btn.getAttribute('data-saved-tab') !== 'interacted';
            });
        });
    }
    function wireNotifTabs() {
        document.querySelectorAll('[data-notif-tab]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('[data-notif-tab]').forEach(function (b) { b.classList.remove('on'); });
                btn.classList.add('on');
                renderNotifs(btn.getAttribute('data-notif-tab'));
            });
        });
        var mark = document.getElementById('hshsMarkRead');
        if (mark) {
            mark.onclick = function () {
                if (store() && store().markAllNotificationsRead) store().markAllNotificationsRead();
                renderNotifs((document.querySelector('[data-notif-tab].on') || {}).getAttribute('data-notif-tab') || 'all');
                syncBadge();
            };
        }
    }
    function wrapNavigate() {
        if (!window.__hshsNavigate || window.__hshsNavigate.__accountWrapped) return;
        var orig = window.__hshsNavigate;
        function wrapped(url, fromHistory) {
            try {
                var next = new URL(url, location.href);
                var file = window.HshsPaths ? HshsPaths.key(next.pathname) : (next.pathname.split('/').pop() || '').toLowerCase().replace(/\.html$/, '');
                var extra = ['more', 'saved', 'notifications'];
                if (extra.indexOf(file) !== -1) {
                    next.pathname = window.HshsPaths ? new URL(HshsPaths.href(file), location.origin).pathname : ('/' + file + '/');
                    url = next.href;
                }
            } catch (e) {}
            return orig(url, fromHistory);
        }
        wrapped.__accountWrapped = true;
        if (orig.__authHard) wrapped.__authHard = true;
        window.__hshsNavigate = wrapped;
    }
    function retargetMore() {
        var more = document.getElementById('openMoreSheet');
        if (!more) return;
        more.setAttribute('href', sub('more.html'));
        more.onclick = function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (window.__hshsCloseMore) window.__hshsCloseMore();
            if (window.__hshsNavigate) window.__hshsNavigate(sub('more.html'));
            else location.href = sub('more.html');
        };
        var grid = document.querySelector('#moreSheet .more-grid');
        if (grid) {
            grid.setAttribute('data-account-links', '1');
            var extra = [
                { href: sub('notifications.html'), tone: 'sky', icon: 'fa-bell', label: 'Alerts' },
                { href: sub('saved.html'), tone: 'gold', icon: 'fa-star', label: 'Saved' },
                { href: sub('more.html'), tone: 'navy', icon: 'fa-ellipsis', label: 'Account' }
            ];
            extra.reverse().forEach(function (item) {
                if (grid.querySelector('a[href="' + item.href + '"]')) return;
                grid.insertAdjacentHTML('afterbegin',
                    '<a href="' + item.href + '" data-tone="' + item.tone + '"><span class="ico"><i class="fas ' + item.icon + '"></i></span><span>' + item.label + '</span></a>'
                );
            });
        }
        document.querySelectorAll('.mobile-tabbar a[data-tab="more"]').forEach(function (a) {
            var file = fileName();
            a.classList.toggle('active', [
                'more.html', 'saved.html', 'notifications.html', 'profile.html', 'settings.html',
                'about.html', 'contat.html', 'contact.html', 'chat.html', 'photos.html',
                'videos.html', 'trending.html', 'spotlight.html', 'polls.html', 'memories.html'
            ].indexOf(file) !== -1);
        });
    }
    function wireTopBar() {
        var bell = document.querySelector('.notification-icon');
        if (bell && !bell.__hshsAccountBound) {
            bell.__hshsAccountBound = true;
            bell.addEventListener('click', function (e) {
                if (window.innerWidth > 1024) return;
                e.preventDefault();
                e.stopPropagation();
                if (window.__hshsNavigate) window.__hshsNavigate(sub('notifications.html'));
                else location.href = sub('notifications.html');
            }, true);
        }
        var profile = document.querySelector('.profile-icon');
        if (profile && !profile.__hshsAccountBound) {
            profile.__hshsAccountBound = true;
            profile.addEventListener('click', function (e) {
                if (window.innerWidth > 1024) return;
                e.preventDefault();
                e.stopPropagation();
                if (window.__hshsNavigate) window.__hshsNavigate(sub('more.html'));
                else location.href = sub('more.html');
            }, true);
        }
    }
    function readHeroSlides() {
        var custom = [];
        try { custom = JSON.parse(localStorage.getItem(HERO_KEY) || '[]') || []; } catch (e) { custom = []; }
        var fromStore = [];
        try {
            var s = store();
            if (s && s.listPosts) {
                fromStore = s.listPosts().map(function (p) { return p.image || p.imageUrl; }).filter(Boolean);
            }
        } catch (e) {}
        var list = [].concat(custom, fromStore, DEFAULT_HERO).filter(function (url, i, arr) {
            return url && arr.indexOf(url) === i;
        });
        if (list.indexOf(BADGE) === -1) list.unshift(BADGE);
        return list.slice(0, 12);
    }
    function dressHero() {
        var hero = document.querySelector('.hero-text');
        if (!hero) return;
        hero.classList.add('hshs-welcome-card');
        if (!hero.querySelector('.hshs-welcome-pill')) {
            var pill = document.createElement('span');
            pill.className = 'hshs-welcome-pill';
            pill.textContent = 'Welcome to';
            hero.insertBefore(pill, hero.firstChild);
        }
        if (!hero.querySelector('.hshs-hero-slides')) {
            var slides = document.createElement('div');
            slides.className = 'hshs-hero-slides';
            slides.setAttribute('aria-hidden', 'true');
            hero.appendChild(slides);
        }
        if (!hero.querySelector('.hshs-hero-badge')) {
            var badge = document.createElement('img');
            badge.className = 'hshs-hero-badge';
            badge.src = BADGE;
            badge.alt = '';
            hero.appendChild(badge);
        }
        var box = hero.querySelector('.hshs-hero-slides');
        var urls = readHeroSlides();
        box.innerHTML = urls.map(function (url, i) {
            return '<img src="' + escapeHtml(url) + '" alt="" class="' + (i === 0 ? 'on' : '') + '">';
        }).join('');
        if (box.__heroTimer) clearInterval(box.__heroTimer);
        var i = 0;
        box.__heroTimer = setInterval(function () {
            var imgs = box.querySelectorAll('img');
            if (imgs.length < 2) return;
            imgs[i].classList.remove('on');
            i = (i + 1) % imgs.length;
            imgs[i].classList.add('on');
        }, 5200);
    }
    function addProfileExtras() {
        var root = document.getElementById('hshsProfileRoot');
        if (!root || root.querySelector('.hshs-profile-more')) return;
        var meUser = window.hshsAuthUser && !window.hshsAuthUser.isAnonymous ? window.hshsAuthUser : null;
        var params = new URLSearchParams(location.search);
        var key = params.get('u') || params.get('id');
        var lookingAtSelf = !key || (meUser && (key === meUser.id || key === meUser.username));
        if (!lookingAtSelf) return;
        var sheet = root.querySelector('.hshs-profile-sheet') || root;
        var extras = document.createElement('div');
        extras.className = 'hshs-profile-more';
        extras.innerHTML =
            menuItem(sub('settings.html'), 'fa-gear', 'Settings', 'Theme and account') +
            menuItem(sub('settings.html') + '#privacy', 'fa-shield-halved', 'Privacy', 'Privacy controls') +
            menuItem(sub('about.html'), 'fa-graduation-cap', 'About', 'About HSHS World');
        sheet.appendChild(extras);
    }
    function wireSettingsTheme() {
        var account = document.getElementById('accountTab');
        if (!account || document.getElementById('hshsAccountTheme')) return;
        var row = document.createElement('div');
        row.className = 'hshs-theme-row';
        row.id = 'hshsAccountTheme';
        row.innerHTML =
            '<div><b>Appearance</b><div style="color:var(--text-secondary);font-size:.8rem">Theme lives in account settings</div></div>' +
            '<div class="hshs-theme-picks">' +
            '<button type="button" class="hshs-theme-pick" data-theme-pick="dark">Dark</button>' +
            '<button type="button" class="hshs-theme-pick" data-theme-pick="light">Light</button>' +
            '</div>';
        account.insertBefore(row, account.firstChild);
        function paint() {
            var cur = window.__hshsReadTheme ? window.__hshsReadTheme() : 'light';
            row.querySelectorAll('[data-theme-pick]').forEach(function (btn) {
                btn.classList.toggle('on', btn.getAttribute('data-theme-pick') === cur);
            });
        }
        row.querySelectorAll('[data-theme-pick]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var next = btn.getAttribute('data-theme-pick');
                try { localStorage.setItem('theme', JSON.stringify(next)); } catch (e) {}
                if (window.syncHshsTheme) window.syncHshsTheme();
                paint();
            });
        });
        paint();
        if (location.hash === '#theme' || location.hash === '#privacy') {
            var tab = location.hash.replace('#', '');
            var btn = document.querySelector('.tab-btn[data-tab="' + tab + '"]') || document.querySelector('.tab-btn[data-tab="account"]');
            if (tab === 'privacy') btn = document.querySelector('.tab-btn[data-tab="privacy"]') || btn;
            if (btn) btn.click();
        }
    }
    function boot() {
        wrapNavigate();
        retargetMore();
        ['more.html', 'saved.html', 'notifications.html', 'about.html', 'settings.html', 'chat.html'].forEach(function (f) {
            var cache = window.__hshsPageCache = window.__hshsPageCache || {};
            if (cache[f]) return;
            var href = new URL(sub(f), location.href).href;
            fetch(href, { credentials: 'same-origin' }).then(function (res) {
                return res.ok ? res.text() : null;
            }).then(function (html) {
                if (!html) return;
                cache[href] = html;
                cache[f] = html;
            }).catch(function () {});
        });
        fillMorePage();
        renderSaved();
        renderInteracted();
        renderNotifs('all');
        wireSavedTabs();
        wireNotifTabs();
        wireTopBar();
        wireSettingsTheme();
        dressHero();
        addProfileExtras();
        syncBadge();
    }

    window.__hshsToggleSave = toggleSave;
    window.__hshsIsSaved = function (id) {
        if (!window.db || !window.db.isSaved) return Promise.resolve(false);
        return window.db.isSaved(id);
    };
    window.__hshsSetHeroSlides = function (urls) {
        localStorage.setItem(HERO_KEY, JSON.stringify(urls || []));
        dressHero();
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    document.addEventListener('hshs:page', boot);
    document.addEventListener('hshs:notify', syncBadge);
})();
