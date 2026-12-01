(function () {
    if (window.__hshsEngage) return;
    window.__hshsEngage = true;

    function store() { return window.HshsStore; }

    function escapeHtml(s) {
        return String(s || '').replace(/[&<>"']/g, function (ch) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
        });
    }

    function heartBurst(el) {
        if (!el) return;
        var burst = document.createElement('span');
        burst.className = 'hshs-heart-burst';
        burst.innerHTML = '<i class="fas fa-heart"></i>';
        el.appendChild(burst);
        setTimeout(function () { if (burst.parentNode) burst.remove(); }, 700);
    }

    function bindCard(card) {
        if (!card || card.__hshsEngageBound) return;
        card.__hshsEngageBound = true;
        var postId = card.getAttribute('data-post-id') || card.getAttribute('data-id');
        if (!postId) return;
        var s = store();
        if (!s) return;

        var likeBtn = card.querySelector('.like-action, [data-action="like"], .hshs-like-btn');
        var saveBtn = card.querySelector('.save-action, [data-action="save"], .hshs-save-btn');
        var commentBtn = card.querySelector('.comment-action, [data-action="comment"], .hshs-comment-btn');

        function refreshLike() {
            if (!likeBtn) return;
            var liked = s.isLiked ? s.isLiked(postId) : false;
            var post = (s.listPosts() || []).find(function (p) { return p.id === postId; });
            var count = post ? (post.likes || 0) : 0;
            likeBtn.classList.toggle('is-on', liked);
            likeBtn.classList.toggle('liked', liked);
            var icon = likeBtn.querySelector('i');
            if (icon) {
                icon.classList.toggle('fas', liked);
                icon.classList.toggle('far', !liked);
                icon.classList.add('fa-heart');
            }
            var countEl = likeBtn.querySelector('.action-count, .count, [data-count]');
            if (countEl) countEl.textContent = count;
        }

        function refreshSave() {
            if (!saveBtn) return;
            var saved = s.isSaved ? s.isSaved(postId) : false;
            saveBtn.classList.toggle('is-on', saved);
            var icon = saveBtn.querySelector('i');
            if (icon) {
                icon.classList.toggle('fas', saved);
                icon.classList.toggle('far', !saved);
                icon.classList.add('fa-bookmark');
            }
        }

        if (likeBtn) {
            likeBtn.onclick = function (e) {
                e.preventDefault();
                e.stopPropagation();
                var res = s.toggleLike(postId);
                if (res && res.ok) {
                    refreshLike();
                    if (res.liked) heartBurst(likeBtn);
                }
            };
            refreshLike();
        }

        if (saveBtn) {
            saveBtn.onclick = function (e) {
                e.preventDefault();
                e.stopPropagation();
                var res = s.toggleSave(postId);
                if (res && res.ok) refreshSave();
            };
            refreshSave();
        }

        if (commentBtn) {
            commentBtn.onclick = function (e) {
                e.preventDefault();
                e.stopPropagation();
                openCommentSheet(postId, card);
            };
        }

        // Double-tap / double-click to like
        var media = card.querySelector('.post-media, img, video');
        if (media && !media.__hshsDbl) {
            media.__hshsDbl = true;
            var lastTap = 0;
            media.addEventListener('click', function (e) {
                var now = Date.now();
                if (now - lastTap < 320) {
                    e.preventDefault();
                    var res = s.toggleLike(postId);
                    if (res && res.ok && res.liked) {
                        refreshLike();
                        heartBurst(card);
                        var overlay = document.getElementById('doubleTapOverlay');
                        if (overlay) {
                            overlay.classList.add('active');
                            setTimeout(function () { overlay.classList.remove('active'); }, 600);
                        }
                    } else if (res && res.ok) refreshLike();
                }
                lastTap = now;
            });
        }
    }

    function openCommentSheet(postId, card) {
        var s = store();
        var post = s && s.listPosts ? (s.listPosts() || []).find(function (item) { return String(item.id) === String(postId); }) : null;
        var comments = window.HshsComments;
        var target = comments && comments.resolveTarget ? comments.resolveTarget(card, post) : null;
        if (!target) {
            if (window.Utils && Utils.showToast) Utils.showToast('Comments are available for published posts, photos and videos.', 'info');
            return;
        }
        comments.open(target.collection, target.id, card);
    }

    function scan(root) {
        var scope = root || document;
        scope.querySelectorAll('[data-post-id], .post-card, .hshs-profile-post, .featured-card').forEach(bindCard);
    }

    function boot() {
        scan(document);
        // Observe feed mutations (gallery infinite scroll)
        var feed = document.getElementById('galleryFeed') || document.getElementById('photosGrid');
        if (feed && !feed.__hshsEngageObs) {
            feed.__hshsEngageObs = true;
            var mo = new MutationObserver(function () { scan(feed); });
            mo.observe(feed, { childList: true, subtree: true });
        }
    }

    window.__hshsBindEngage = scan;
    window.__hshsOpenComment = openCommentSheet;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    document.addEventListener('hshs:page', boot);
})();
