class VideosPage {
    constructor() {
        this.videos = [];
        this.filtered = [];
        this.index = 0;
        this.filter = "all";
        this.search = "";
        this.pageSize = 12;
        this.loading = false;
        this.hasMore = true;
        this.previewCleanups = [];
        this.previewObserver = null;
        this.init();
    }
    async init() {
        this.bindFilters();
        this.bindSearch();
        this.bindLoadMore();
        this.bindPlayer();
        document.getElementById("uploadVideoBtn")?.addEventListener("click", () => {
            const target = document.querySelector('[data-route="admin"]') || document.querySelector('a[href*="admin"]');
            if (target) target.click();
            else window.location.href = window.HshsPaths ? HshsPaths.href("admin") : "/admin/";
        });
        await this.load(false);
    }
    async load(append = false) {
        if (this.loading || (append && !this.hasMore)) return;
        const container = document.getElementById("videosContainer");
        if (!container) return;
        this.loading = true;
        var moreBtn = document.getElementById("loadMoreVideos");
        var inline = (append && moreBtn && window.HshsLoading && HshsLoading.inline) ? HshsLoading.inline(moreBtn, 'sm') : null;
        if (!append) container.innerHTML = this.skeletons();
        try {
            const mediaSlots = await import("/js/media-slots.js?v=261129reports1");
            await mediaSlots.loadSlots(["videos_page"], { videos_page: container }, {
                renderers: {
                    videos_page: (slot, items) => {
                        this.videos = (items || []).filter(item => item.video).map((item, index) => {
                            const rawTitle = String(item.title || item.caption || "").trim();
                            const title = /^(campus moment|hshs moment|campus video)$/i.test(rawTitle) ? "" : rawTitle;
                            return {
                                id: item.id,
                                title,
                                description: item.description || item.caption || "",
                                type: "video",
                                videoUrl: item.videoUrl || item.src,
                                video_url: item.videoUrl || item.src,
                                thumbnailUrl: item.poster || "",
                                thumbnail_url: item.poster || "",
                                likes: item.likes,
                                views: item.views,
                                author: item.author || item.creator || "",
                                authorId: item.authorId || item.userId || "",
                                createdAt: item.createdAt || item.created_at || "",
                                duration: item.duration || item.durationLabel || "",
                                durationLabel: item.durationLabel || item.duration || "",
                                table: item.table || "videos",
                                category: item.category || "",
                                featured: index < 2
                            };
                        });
                        this.hasMore = false;
                        this.apply();
                        return this.videos.length;
                    }
                }
            });
        } catch (error) {
            console.error("Managed videos slot failed:", error);
            this.videos = [];
            this.hasMore = false;
            this.apply();
        } finally {
            if (inline) inline.hide();
            this.loading = false;
            const loadMore = document.getElementById("loadMoreVideos");
            if (loadMore) {
                loadMore.hidden = true;
            }
        }
    }
    skeletons() {
        return Array.from({ length: 6 }, () => `<article class="vibe-row is-loading"><div class="shot"></div><div class="copy"></div></article>`).join("");
    }
    apply() {
        const q = this.search.trim().toLowerCase();
        this.filtered = this.videos.filter(v => {
            if (this.filter === "trending") return (v.views || 0) > 0 || (v.likes || 0) > 0;
            if (this.filter === "latest") return true;
            if (this.filter !== "all" && v.category && String(v.category).toLowerCase() !== this.filter) return false;
            if (!q) return true;
            const hay = `${v.title} ${v.description} ${v.author}`.toLowerCase();
            return hay.includes(q);
        });
        this.render();
    }
    render() {
        const container = document.getElementById("videosContainer");
        const hero = document.getElementById("videosHero") || document.querySelector(".videos-hero");
        const title = document.getElementById("videosSectionTitle");
        if (!container) return;
        const featureCards = this.filtered.filter(v => v.featured).slice(0, 2);
        const list = this.filtered.filter(v => !featureCards.includes(v));
        if (hero) hero.innerHTML = featureCards.map((v, i) => this.featCard(v, this.filtered.indexOf(v), i === 0)).join("");
        container.innerHTML = list.map(v => this.rowCard(v, this.filtered.indexOf(v))).join("");
        if (title) title.textContent = this.filter === "trending" ? "Trending Videos" : this.filter === "latest" ? "Latest Videos" : this.filter === "all" ? "Latest Videos" : this.label(this.filter) + " Videos";
        document.querySelectorAll("[data-video-index]").forEach(el => {
            el.onclick = () => this.play(Number(el.dataset.videoIndex));
            if (el.dataset.keyboardWired !== "1") {
                el.dataset.keyboardWired = "1";
                el.addEventListener("keydown", event => {
                    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); this.play(Number(el.dataset.videoIndex)); }
                });
            }
        });
        this.enhanceCards();
    }
    featCard(v, index, first) {
        const title = String(v.title || '').trim();
        const thumb = this.attr(this.safeMedia(v.thumbnailUrl || v.thumbnail_url || v.thumbnail || v.posterUrl || ''));
        const likes = v.likes == null ? '' : this.num(v.likes) + ' likes';
        const views = v.views == null ? '' : this.num(v.views) + ' views';
        const counts = [likes, views].filter(Boolean).join(' · ');
        const author = v.author || v.creator || v.username || '';
        const date = v.createdAt ? this.ago(v.createdAt) : '';
        const details = [author, date].filter(Boolean).join(' · ');
        const dur = v.duration || v.durationLabel || '';
        const report = this.reportButton(v);
        return `<article class="vibe-feat is-loading" role="button" tabindex="0" aria-label="Play ${this.escape(title || 'video')}" data-video-index="${index}" data-video-url="${this.attr(this.safeMedia(v.videoUrl || v.video_url || ''))}">
            ${thumb ? `<img src="${thumb}" alt="${this.escape(v.altText || title)}" loading="lazy" decoding="async">` : ''}${report}
            <span class="vibe-type">Vibe</span>
            <span class="play"><i class="fas fa-play"></i></span>
            ${first ? `<span class="badge">FEATURED</span>` : ""}
            ${dur ? `<span class="dur">${this.escape(String(dur))}</span>` : ''}
            <div class="meta">${title ? `<b>${this.escape(title)}</b>` : ''}${details ? `<small>${this.escape(details)}</small>` : ''}${counts ? `<small class="media-counts">${this.escape(counts)}</small>` : ''}</div>
        </article>`;
    }
    rowCard(v, index) {
        const title = String(v.title || '').trim();
        const thumb = this.attr(v.thumbnailUrl || v.thumbnail_url || v.thumbnail || v.posterUrl || '');
        const likes = v.likes == null ? '' : this.num(v.likes) + ' likes';
        const views = v.views == null ? '' : this.num(v.views) + ' views';
        const counts = [likes, views].filter(Boolean).join(' · ');
        const author = v.author || v.creator || v.username || '';
        const date = v.createdAt ? this.ago(v.createdAt) : '';
        const details = [author, date].filter(Boolean).join(' · ');
        const dur = v.duration || v.durationLabel || '';
        const report = this.reportButton(v);
        return `<article class="vibe-row is-loading" role="button" tabindex="0" aria-label="Play ${this.escape(title || 'video')}" data-video-index="${index}" data-video-url="${this.attr(v.videoUrl || v.video_url || '')}">
            <div class="shot">${thumb ? `<img src="${thumb}" alt="${this.escape(v.altText || title)}" loading="lazy" decoding="async">` : ''}<span class="play"><i class="fas fa-play"></i></span>${dur ? `<span class="dur">${this.escape(String(dur))}</span>` : ''}</div>
            <div class="copy"><span class="vibe-type">Vibe</span>${title ? `<b>${this.escape(title)}</b>` : ''}${details ? `<small>${this.escape(details)}</small>` : ''}${counts ? `<small class="media-counts">${this.escape(counts)}</small>` : ''}</div>
            <button type="button" class="more" aria-label="More options" data-video-more="${index}">⋯</button>${report}
        </article>`;
    }
    reportButton(v) {
        const uid = window.hshsAuthUser && window.hshsAuthUser.uid;
        if (!uid || !v.id || !v.authorId || String(uid) === String(v.authorId)) return '';
        return `<button type="button" class="video-report-action" data-hshs-report="1" data-report-table="${this.attr(v.table || 'videos')}" data-report-id="${this.attr(v.id)}" data-report-author="${this.attr(v.authorId)}" aria-label="Report video">Report</button>`;
    }
    enhanceCards() {
        if (!window.HshsMediaCards) return;
        document.querySelectorAll('[data-video-url]').forEach(el => {
            if (el.dataset.mediaChecked === '1') return;
            el.dataset.mediaChecked = '1';
            const img = el.querySelector('img');
            const finish = ok => {
                if (!ok) { el.remove(); return; }
                el.classList.remove('is-loading');
                el.classList.add('is-loaded');
            };
            const captureFallback = () => {
                const url = el.getAttribute('data-video-url');
                if (!url) { finish(false); return; }
                window.HshsMediaCards.capturePoster(url, poster => {
                    if (!poster) { finish(false); return; }
                    const replacement = document.createElement('img');
                    replacement.alt = '';
                    replacement.src = poster;
                    replacement.addEventListener('load', () => finish(true), { once: true });
                    replacement.addEventListener('error', () => finish(false), { once: true });
                    if (img) img.replaceWith(replacement);
                    else el.insertBefore(replacement, el.firstChild);
                });
            };
            if (img) {
                if (img.complete) {
                    if (img.naturalWidth > 0) finish(true);
                    else captureFallback();
                } else {
                    img.addEventListener('load', () => finish(true), { once: true });
                    img.addEventListener('error', captureFallback, { once: true });
                }
                return;
            }
            captureFallback();
        });
    }
    bindFilters() {
        document.querySelectorAll('[data-video-filter]').forEach(btn => {
            btn.addEventListener('click', () => {
                this.filter = btn.getAttribute('data-video-filter') || 'all';
                document.querySelectorAll('[data-video-filter]').forEach(b => b.classList.toggle('active', b === btn));
                this.apply();
            });
        });
    }
    bindSearch() {
        const input = document.getElementById('videosSearch');
        if (!input) return;
        input.addEventListener('input', () => {
            this.search = input.value || '';
            this.apply();
        });
    }
    bindLoadMore() {
        document.getElementById('loadMoreVideos')?.addEventListener('click', () => this.load(true));
    }
    bindPlayer() {
        const modal = document.getElementById('videoPlayerModal');
        const player = document.getElementById('videoPlayer');
        const close = document.getElementById('closeVideoPlayer');
        close?.addEventListener('click', () => this.closePlayer());
        modal?.addEventListener('click', e => { if (e.target === modal) this.closePlayer(); });
        const current = document.getElementById('currentTime'), duration = document.getElementById('durationTime'), fill = document.getElementById('progressFill'), progress = document.getElementById('progressBar');
        player?.addEventListener('loadedmetadata', () => { if (duration) duration.textContent = this.time(player.duration); });
        player?.addEventListener('timeupdate', () => { if (current) current.textContent = this.time(player.currentTime); if (fill && player.duration) fill.style.width = ((player.currentTime / player.duration) * 100) + '%'; });
        progress?.addEventListener('click', e => { if (!player?.duration) return; const r = progress.getBoundingClientRect(); player.currentTime = ((e.clientX - r.left) / r.width) * player.duration; });
    }
    play(index) {
        const v = this.filtered[index];
        if (!v) return;
        this.index = index;
        const modal = document.getElementById('videoPlayerModal');
        const player = document.getElementById('videoPlayer');
        const title = document.getElementById('videoPlayerTitle');
        if (title) title.textContent = v.title || 'Video';
        if (player) {
            player.src = this.safeMedia(v.videoUrl || v.video_url || '');
            player.play?.().catch(() => {});
        }
        modal?.classList.add('active');
        document.body.classList.add('modal-open');
    }
    closePlayer() {
        const modal = document.getElementById('videoPlayerModal');
        const player = document.getElementById('videoPlayer');
        if (player) { player.pause?.(); player.removeAttribute('src'); player.load?.(); }
        modal?.classList.remove('active');
        document.body.classList.remove('modal-open');
    }
    label(key) { return String(key || '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }
    num(n) { const x = Number(n) || 0; if (x >= 1e6) return (x / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; if (x >= 1e3) return (x / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'; return String(x); }
    time(s) { s = Math.max(0, Math.floor(Number(s) || 0)); const m = Math.floor(s / 60), r = s % 60; return m + ':' + String(r).padStart(2, '0'); }
    ago(d) { try { const t = new Date(d).getTime(); if (!t) return ''; const diff = Date.now() - t; const m = Math.floor(diff / 6e4); if (m < 60) return m + 'm'; const h = Math.floor(m / 60); if (h < 24) return h + 'h'; const days = Math.floor(h / 24); if (days < 7) return days + 'd'; return new Date(t).toLocaleDateString(); } catch { return ''; } }
    escape(s) { return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;' }[c])); }
    attr(s) { return this.escape(s).replace(/`/g, ''); }
    safeMedia(url) { try { const u = new URL(url, location.origin); if (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'blob:') return u.href; } catch {} return ''; }
}

if (typeof window !== 'undefined') {
    window.VideosPage = VideosPage;
    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('videosContainer') && !window.__videosPage) {
            window.__videosPage = new VideosPage();
        }
    });
}

export default VideosPage;
