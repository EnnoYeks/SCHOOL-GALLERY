(function () {
    if (window.__hshsSocialActions) return;
    window.__hshsSocialActions = true;

    function store() { return window.HshsStore; }
    function people() { return window.HshsPeople || null; }
    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
        });
    }
    function formatCount(n) {
        n = Number(n || 0);
        if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + 'M';
        if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + 'K';
        return String(n);
    }
    function toast(msg) {
        if (window.Utils && Utils.showToast) Utils.showToast(msg, 'info');
    }
    function stableLegacyId(card) {
        try {
            if (card.getAttribute('data-post-id')) return card.getAttribute('data-post-id');
            var canonicalVideoId = card.getAttribute('data-video-id');
            if (canonicalVideoId) { card.setAttribute('data-post-id', canonicalVideoId); return canonicalVideoId; }
            var canonicalPhotoId = card.getAttribute('data-photo-id');
            if (canonicalPhotoId) { card.setAttribute('data-post-id', canonicalPhotoId); return canonicalPhotoId; }
            var raw = (card.querySelector('.post-title,.photo-title,.vibe-feat .meta b,.vibe-row .copy b,h1,h2,h3,h4') && card.querySelector('.post-title,.photo-title,.vibe-feat .meta b,.vibe-row .copy b,h1,h2,h3,h4').textContent) || '';
            raw = String(raw).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            if (!raw) return null;
            var prefix = card.classList.contains('vibe-feat') || card.classList.contains('vibe-row') ? 'legacy-video-' : 'legacy-post-';
            var id = prefix + raw;
            card.setAttribute('data-post-id', id);
            return id;
        } catch (e) { return null; }
    }
    function socialType(post) {
        var value = String((post && (post._table || post.table || post.type)) || "post").toLowerCase();
        if (value === "video" || value === "videos") return "video";
        if (value === "photo" || value === "photos") return "photo";
        return "post";
    }
    function postFor(card) {
        try {
            var s = store();
            return s && s.getState ? (s.getState().posts || []).find(function (p) { return p.id === card.getAttribute('data-post-id'); }) : null;
        } catch (e) { return null; }
    }
    function localStateSave(s) {
        try {
            if (window.HshsStoreBridge && typeof window.HshsStoreBridge.write === 'function') {
                window.HshsStoreBridge.write(s);
            } else {
                localStorage.setItem('hshsWorldStore_v2', JSON.stringify(s));
            }
            window.__hshsState = s;
        } catch (e) {}
    }
    function ensureLocalPost(card) {
        try {
            var s = store();
            if (!s || !s.getState) return null;
            var existing = postFor(card);
            if (existing) return existing;
            var id = stableLegacyId(card);
            if (!id) return null;
            var titleNode = card.querySelector('h1,h2,h3,h4,.post-title,.card-title,.photo-title,.meta b,.copy b');
            var descNode = card.querySelector('.post-description,.description,.card-description,p');
            var media = card.querySelector('img,video');
            var shadow = {
                id: id,
                type: card.querySelector('video') ? 'video' : 'photo',
                title: titleNode ? String(titleNode.textContent || '').trim() : 'School post',
                description: descNode ? String(descNode.textContent || '').trim() : '',
                category: card.getAttribute('data-category') || 'events',
                image: media ? (media.poster || media.currentSrc || media.src || '') : '',
                imageUrl: media ? (media.poster || media.currentSrc || media.src || '') : '',
                thumbnailUrl: media ? (media.poster || media.currentSrc || media.src || '') : '',
                author: (card.querySelector('.author-row strong,.author,.post-author,.author-name') && card.querySelector('.author-row strong,.author,.post-author,.author-name').textContent) || 'HSHS World',
                authorId: '',
                likes: Number((card.getAttribute('data-likes') || 0)),
                views: Number((card.getAttribute('data-views') || 0)),
                comments: Number((card.getAttribute('data-comments') || 0)),
                shares: Number((card.getAttribute('data-shares') || 0)),
                createdAt: Date.now()
            };
            var state = s.getState();
            state.posts = state.posts || [];
            state.posts.unshift(shadow);
            localStateSave(state);
            return shadow;
        } catch (e) { return null; }
    }
    function setAction(button, active, iconOn, iconOff, label) {
        if (!button) return;
        button.classList.toggle('is-active', !!active);
        var icon = button.querySelector('i');
        if (icon) icon.className = active ? iconOn : iconOff;
        if (label !== undefined) {
            var count = button.querySelector('.action-count');
            if (count) count.textContent = formatCount(label);
        }
    }
    function makeActionBar(card) {
        var actions = card.querySelector('.side-actions');
        if (actions) return actions;
        actions = document.createElement('div');
        actions.className = 'side-actions hshs-generated-actions';

        var likeBtn = document.createElement('button');
        likeBtn.className = 'action-btn like-action';
        likeBtn.type = 'button';
        likeBtn.setAttribute('aria-label', 'Like');
        likeBtn.innerHTML = '<i class="far fa-heart"></i><div class="action-count">0</div>';

        var commentBtn = document.createElement('button');
        commentBtn.className = 'action-btn comment-action';
        commentBtn.type = 'button';
        commentBtn.setAttribute('aria-label', 'Comment');
        commentBtn.innerHTML = '<i class="far fa-comment"></i><div class="action-count">0</div>';

        var saveBtn = document.createElement('button');
        saveBtn.className = 'action-btn save-action';
        saveBtn.type = 'button';
        saveBtn.setAttribute('aria-label', 'Save');
        saveBtn.innerHTML = '<i class="far fa-bookmark"></i><div class="action-count"></div>';

        actions.appendChild(likeBtn);
        actions.appendChild(commentBtn);
        actions.appendChild(saveBtn);
        card.appendChild(actions);
        return actions;
    }
    function wireCard(card) {
        try {
            var s = store();
            if (!s || !card || card.__hshsActionsWired) return;
            var post = postFor(card) || ensureLocalPost(card);
            if (!post) return;
            var actions = card.querySelector('.side-actions');
            if (!actions) actions = makeActionBar(card);
            card.__hshsActionsWired = true;
            var like = actions.querySelector('.like-action');
            var comment = actions.querySelector('.comment-action');
            var save = actions.querySelector('.save-action');
            if (like) {
                like.removeAttribute('onclick');
                var type = socialType(post);
                var database = window.db;
                like.onclick = function (e) {
                    e.preventDefault(); e.stopPropagation();
                    if (!database || !database.toggleLike) { toast('Like service is unavailable.'); return; }
                    like.disabled = true;
                    database.toggleLike(post.id, type).then(function (result) {
                        if (!result || !result.ok) throw new Error('Could not update like.');
                        setAction(like, result.liked, 'fas fa-heart', 'far fa-heart', result.likes);
                    }).catch(function (err) {
                        toast((err && err.message) || 'Sign in to like this post.');
                    }).finally(function () { like.disabled = false; });
                };
                if (database && database.hasLiked) {
                    database.hasLiked(post.id, type).then(function (value) {
                        setAction(like, !!value, 'fas fa-heart', 'far fa-heart', post.likes);
                    }).catch(function () { setAction(like, false, 'fas fa-heart', 'far fa-heart', post.likes); });
                } else {
                    setAction(like, false, 'fas fa-heart', 'far fa-heart', post.likes);
                }
            }
            if (save) {
                save.removeAttribute('onclick');
                var database = window.db;
                save.onclick = function (e) {
                    e.preventDefault(); e.stopPropagation();
                    if (!database || !database.toggleSave) { toast('Save service is unavailable.'); return; }
                    save.disabled = true;
                    database.toggleSave(post.id).then(function (result) {
                        if (!result || !result.ok) throw new Error('Could not update saved posts.');
                        setAction(save, result.saved, 'fas fa-bookmark', 'far fa-bookmark');
                        save.setAttribute('aria-label', result.saved ? 'Remove from saved' : 'Save post');
                    }).catch(function (err) {
                        toast((err && err.message) || 'Sign in to save this post.');
                    }).finally(function () { save.disabled = false; });
                };
                if (database && database.isSaved) {
                    database.isSaved(post.id).then(function (value) {
                        setAction(save, !!value, 'fas fa-bookmark', 'far fa-bookmark');
                    }).catch(function () { setAction(save, false, 'fas fa-bookmark', 'far fa-bookmark'); });
                } else {
                    setAction(save, false, 'fas fa-bookmark', 'far fa-bookmark');
                }
            }
            var viewerUid = (window.hshsAuthUser && window.hshsAuthUser.uid) || '';
            var ownerId = String(post.authorId || post.author_id || '');
            var reportId = String(post.id || '');
            if (viewerUid && ownerId && viewerUid !== ownerId && /^[0-9a-f-]{36}$/i.test(reportId) && !card.querySelector('[data-hshs-report]')) {
                var report = document.createElement('button');
                report.type = 'button';
                report.className = 'action-btn report-action';
                report.textContent = 'Report';
                report.setAttribute('data-hshs-report', '1');
                var reportTable = post._table || post.table || (card.getAttribute('data-video-id') ? 'videos' : (card.getAttribute('data-photo-id') || post.type === 'photo' ? 'photos' : (post.type === 'video' ? 'videos' : 'posts')));
                report.setAttribute('data-report-table', reportTable);
                report.setAttribute('data-report-id', reportId);
                report.setAttribute('data-report-author', ownerId);
                actions.appendChild(report);
            }
            if (comment) {
                comment.onclick = function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    var comments = window.HshsComments;
                    var target = comments && comments.resolveTarget ? comments.resolveTarget(card, post) : null;
                    if (!target) {
                        toast('Comments are available for published posts, photos and videos.');
                        return;
                    }
                    comments.open(target.collection, target.id, card);
                };
            }
        } catch (e) { /* ignore wiring errors */ }
    }

    /** Follow buttons: Firebase via HshsPeople, not local-only HshsStore */
    function wirePeople(root) {
        try {
            (root || document).querySelectorAll('.hshs-people-card').forEach(function (card) {
                try {
                    var uid = card.getAttribute('data-uid');
                    var actions = card.querySelector('.hshs-people-actions');
                    if (!uid || !actions || actions.querySelector('[data-follow]')) return;

                    var btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'hshs-follow-btn hshs-follow-person';
                    btn.setAttribute('data-follow', uid);
                    btn.textContent = 'Follow';
                    btn.disabled = true;
                    actions.insertBefore(btn, actions.firstChild);

                    function paint(following) {
                        btn.disabled = false;
                        btn.textContent = following ? 'Following' : 'Follow';
                        btn.classList.toggle('is-on', !!following);
                    }

                    var api = people();
                    if (api && api.isFollowing) {
                        api.isFollowing(uid).then(function (v) { paint(!!v); }).catch(function () { paint(false); });
                    } else {
                        var s = store();
                        paint(!!(s && s.isFollowing && s.isFollowing(uid)));
                    }

                    btn.onclick = function (e) {
                        e.preventDefault();
                        e.stopPropagation();
                        btn.disabled = true;
                        var p = people();
                        if (p && p.toggleFollow) {
                            p.toggleFollow(uid).then(function (result) {
                                if (!result || !result.ok) {
                                    toast((result && result.error) || 'Could not follow');
                                    btn.disabled = false;
                                    return;
                                }
                                paint(!!result.following);
                            }).catch(function (err) {
                                toast((err && err.message) || 'Could not follow');
                                btn.disabled = false;
                            });
                            return;
                        }
                        toast('Follow service is unavailable. Please sign in again.');
                        btn.disabled = false;
                    };
                } catch (e) { /* per-card ignore */ }
            });
        } catch (e) { /* ignore */ }
    }
    function scan(root) {
        try {
            var scope = root || document;
            var selector = '[data-post-id], [data-photo-id], [data-video-id], .vibe-feat, .vibe-row';
            var cards = [];
            if (scope.nodeType === 1 && scope.matches && scope.matches(selector)) cards.push(scope);
            if (scope.querySelectorAll) cards = cards.concat(Array.from(scope.querySelectorAll(selector)));
            cards.forEach(function (card) {
                try {
                    if (!card.getAttribute('data-post-id')) stableLegacyId(card);
                    wireCard(card);
                } catch (e) {}
            });
            wirePeople(scope);
        } catch (e) { /* ignore scan errors */ }
    }
    function refreshCommentCounts() {
        if (window.HshsComments && window.HshsComments.refresh) window.HshsComments.refresh(document);
    }
    function init() {
        scan(document);
        refreshCommentCounts();
        try {
            var observer = new MutationObserver(function (records) {
                var cardsChanged = false;
                var selector = '[data-post-id], [data-photo-id], [data-video-id], [data-buzz-id], [data-id], .vibe-feat, .vibe-row';
                records.forEach(function (record) {
                    record.addedNodes.forEach(function (node) {
                        if (node.nodeType !== 1 || (node.closest && node.closest('#hshsCommentSheet'))) return;
                        var hasMediaCard = (node.matches && node.matches(selector)) ||
                            (node.querySelector && node.querySelector(selector));
                        if (!hasMediaCard) return;
                        scan(node);
                        cardsChanged = true;
                    });
                });
                if (cardsChanged) refreshCommentCounts();
            });
            observer.observe(document.body, { childList: true, subtree: true });
        } catch (e) { /* ignore observer errors */ }
        document.addEventListener('hshs:storechange', function () { try { scan(document); refreshCommentCounts(); } catch (e) {} });
        document.addEventListener('hshs:notify', function () { try { scan(document); } catch (e) {} });
        document.addEventListener('hshs:auth', function () { try { scan(document); refreshCommentCounts(); } catch (e) {} });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
