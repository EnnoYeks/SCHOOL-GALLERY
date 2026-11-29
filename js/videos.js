/* videos.js — updated for premium cards. Full file retained with targeted changes. */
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
                                likes: Number(item.likes) > 0 ? Number(item.likes) : null,
                                views: Number(item.views) > 0 ? Number(item.views) : null,
                                comments: Number(item.comments) > 0 ? Number(item.comments) : null,
                                createdAt: item.createdAt,
                                author: item.author || "",
                                authorId: item.authorId || "",
                                table: item.table || "videos",
                                altText: item.altText || "",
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
                loadMore.disabled = false;
            }
        }
    }
    safeMedia(value) {
        const ref = String(value || '').trim();
        if (/^(blob:|data:)/i.test(ref)) return '';
        if (/^https?:\/\//i.test(ref) || /^\/?assets\//i.test(ref)) return ref;
        return '';
    }
    apply() {
        let videos = [...this.videos];
        if (this.filter === "latest") videos.sort((a,b) => this.date(b.createdAt) - this.date(a.createdAt));
        else if (this.filter === "trending") videos.sort((a,b) => ((+b.trendingScore || this.score(b)) - (+a.trendingScore || this.score(a))));
        else if (this.filter !== "all") videos = videos.filter(v => String(v.category || "").toLowerCase().replace(/\s+/g,"-") === this.filter);
        if (this.search) videos = videos.filter(v => [v.title,v.description,v.category,v.author].join(" ").toLowerCase().includes(this.search));
        const seen = new Set();
        videos = videos.filter(video => {
            const key = this.safeMedia(video.videoUrl || video.video_url);
            if (!key || seen.has(key)) return false;
            video._safeVideoUrl = key;
            video._safeThumbnailUrl = this.safeMedia(video.thumbnailUrl || video.thumbnail_url || video.thumbnail || video.posterUrl || '');
            seen.add(key);
            return true;
        });
        this.filtered = videos;
        this.render();
    }
    render() {
        const container = document.getElementById("videosContainer");
        const hero = document.getElementById("featuredVideo");
        const title = document.getElementById("videoSectionTitle");
        const section = document.getElementById("featuredVideoSection");
        if (!container) return;
        if (!this.filtered.length) {
            if (hero) hero.innerHTML = "";
            if (section) section.hidden = !this.videos.length;
            const librarySection = container.closest(".video-library-section");
            if (librarySection) librarySection.hidden = !this.videos.length;
            container.hidden = !this.videos.length;
            container.innerHTML = this.videos.length ? '<div class="library-empty">No videos match this filter.</div>' : "";
            if (title) title.textContent = this.filter === "all" ? "Latest Videos" : this.label(this.filter) + " Videos";
            return;
        }
        container.hidden = false;
        const librarySection = container.closest(".video-library-section");
        if (librarySection) librarySection.hidden = false;
        if (section) section.hidden = false;
        const featured = this.filtered.filter(v => v.featured).slice(0, 2);
        const featuredIds = new Set(featured.map(v => v.id));
        const rest = this.filtered.filter(v => !featuredIds.has(v.id));
        const featureCards = featured.length ? featured : this.filtered.slice(0, 2);
        const list = featured.length ? rest : this.filtered.slice(2);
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
    statsRow(v){ const i=[]; if(Number(v.likes)>0) i.push('<span><svg aria-hidden="true"><use href="#i-heart"/></svg>'+this.num(v.likes)+'</span>'); if(Number(v.views)>0) i.push('<span><svg aria-hidden="true"><use href="#i-eye"/></svg>'+this.num(v.views)+'</span>'); if(Number(v.comments)>0) i.push('<span><svg aria-hidden="true"><use href="#i-message"/></svg>'+this.num(v.comments)+'</span>'); return i.length?'<div class="media-stats">'+i.join('')+'</div>':''; }
    featCard(v, index, first) {
        const title = String(v.title || '').trim();
        const thumb = this.attr(this.safeMedia(v.thumbnailUrl || v.thumbnail_url || v.thumbnail || v.posterUrl || ''));
        const author = v.author || v.creator || v.username || '';
        const date = v.createdAt ? this.ago(v.createdAt) : '';
        const details = [author, date].filter(Boolean).join(' · ');
        const report = this.reportButton(v);
        const stats = this.statsRow(v);
        return `<article class="vibe-feat is-loading" role="button" tabindex="0" aria-label="Play ${this.escape(title || 'video')}" data-video-index="${index}" data-video-url="${this.attr(this.safeMedia(v.videoUrl || v.video_url || ''))}">
            ${thumb ? `<img src="${thumb}" alt="${this.escape(v.altText || title)}" loading="lazy" decoding="async">` : ''}${report}
            <span class="vibe-type">Vibe</span>
            <span class="play"><i><svg aria-hidden="true"><use href="#i-play"/></svg></i></span>
            ${first ? `<span class="badge">FEATURED</span>` : ""}
            <div class="meta">${title ? `<b>${this.escape(title)}</b>` : ''}${details ? `<small>${this.escape(details)}</small>` : ''}${stats}</div>
        </article>`;
    }
    rowCard(v, index) {
        const title = String(v.title || '').trim();
        const thumb = this.attr(this.safeMedia(v.thumbnailUrl || v.thumbnail_url || v.thumbnail || v.posterUrl || ''));
        const author = v.author || v.creator || v.username || '';
        const date = v.createdAt ? this.ago(v.createdAt) : '';
        const details = [author, date].filter(Boolean).join(' · ');
        const report = this.reportButton(v);
        const stats = this.statsRow(v);
        return `<article class="vibe-row is-loading" role="button" tabindex="0" aria-label="Play ${this.escape(title || 'video')}" data-video-index="${index}" data-video-url="${this.attr(this.safeMedia(v.videoUrl || v.video_url || ''))}">
            <div class="shot">${thumb ? `<img src="${thumb}" alt="${this.escape(v.altText || title)}" loading="lazy" decoding="async">` : ''}<span class="play"><i><svg aria-hidden="true"><use href="#i-play"/></svg></i></span></div>
            <div class="copy"><span class="vibe-type">Vibe</span>${report}${title ? `<b>${this.escape(title)}</b>` : ''}${details ? `<small>${this.escape(details)}</small>` : ''}${stats}</div>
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
            const url = el.getAttribute('data-video-url');
            if (!url) { finish(false); return; }
            window.HshsMediaCards.capturePoster(url, poster => {
                if (!poster) { finish(false); return; }
                const replacement = document.createElement('img');
                replacement.alt = '';
                replacement.src = poster;
                replacement.addEventListener('load', () => finish(true), { once: true });
                replacement.addEventListener('error', () => finish(false), { once: true });
                el.insertBefore(replacement, el.firstChild);
            });
        });
    }
    skeletons(){return "<article class=\"vibe-skel-row\"><div class=\"frame vibe-shine\"></div><div class=\"lines\"><div class=\"line vibe-shine\"></div><div class=\"line short vibe-shine\"></div></div></article>".repeat(5);}
    bindFilters(){
        document.querySelectorAll(".video-tab").forEach(tab => tab.addEventListener("click", () => {
            document.querySelectorAll(".video-tab").forEach(x => x.classList.remove("active"));
            tab.classList.add("active");
            this.filter = tab.dataset.filter || "all";
            this.apply();
        }));
        document.querySelectorAll("[data-filter-jump]").forEach(btn => btn.addEventListener("click", () => {
            const name = btn.getAttribute("data-filter-jump");
            const tab = document.querySelector('.video-tab[data-filter="' + name + '"]');
            tab?.click();
        }));
    }
    bindSearch(){document.getElementById("searchInput")?.addEventListener("input", e => { this.search = e.target.value.toLowerCase().trim(); this.apply(); });}
    bindLoadMore(){document.getElementById("loadMoreVideos")?.addEventListener("click", () => this.load(true));}
    setPlayIcon(playing) {
        const btn = document.getElementById("playPauseBtn");
        if (!btn) return;
        btn.innerHTML = playing
            ? '<svg aria-hidden="true"><use href="#i-pause"/></svg>'
            : '<svg aria-hidden="true"><use href="#i-play"/></svg>';
    }
    closePlayer() {
        const player = document.getElementById("videoPlayer");
        const modal = document.getElementById("videoPlayerModal");
        player?.pause();
        if (player) { player.removeAttribute("src"); player.load(); }
        modal?.classList.remove("active");
        document.body.style.overflow = "";
    }
    bindPlayer(){
        const modal = document.getElementById("videoPlayerModal"), player = document.getElementById("videoPlayer");
        const current = document.getElementById("currentTime"), duration = document.getElementById("durationTime"), fill = document.getElementById("progressFill"), progress = document.getElementById("progressBar");
        document.getElementById("playerClose")?.addEventListener("click", () => this.closePlayer());
        modal?.addEventListener("click", e => { if (e.target === modal) this.closePlayer(); });
        this._keyHandler = (e) => {
            if (!modal?.classList.contains("active")) return;
            if (e.key === "Escape") this.closePlayer();
            if (e.key === " " || e.key === "Spacebar") { e.preventDefault(); player?.paused ? player.play().catch(()=>{}) : player?.pause(); }
            if (e.key === "ArrowLeft") player && (player.currentTime = Math.max(0, player.currentTime - 5));
            if (e.key === "ArrowRight") player && (player.currentTime = Math.min(player.duration || 0, player.currentTime + 5));
            if (e.key.toLowerCase() === "m") player && (player.muted = !player.muted);
            if (e.key.toLowerCase() === "f") player?.requestFullscreen?.();
        };
        document.addEventListener("keydown", this._keyHandler);
        document.getElementById("playPauseBtn")?.addEventListener("click", () => { if (player) player.paused ? player.play().catch(()=>{}) : player.pause(); });
        document.getElementById("fullscreenBtn")?.addEventListener("click", () => player?.requestFullscreen?.());
        player?.addEventListener("loadedmetadata", () => { if (duration) duration.textContent = this.time(player.duration); });
        player?.addEventListener("timeupdate", () => { if (current) current.textContent = this.time(player.currentTime); if (fill && player.duration) fill.style.width = ((player.currentTime / player.duration) * 100) + "%"; });
        progress?.addEventListener("pointerdown", e => {
            if (!player?.duration) return;
            const r = progress.getBoundingClientRect();
            const set = clientX => { player.currentTime = Math.max(0, Math.min(player.duration, ((clientX - r.left) / r.width) * player.duration)); };
            set(e.clientX);
            const move = ev => set(ev.clientX);
            const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); };
            document.addEventListener("pointermove", move);
            document.addEventListener("pointerup", up);
        });
        player?.addEventListener("play", () => this.setPlayIcon(true));
        player?.addEventListener("pause", () => this.setPlayIcon(false));
        document.getElementById("prevVideo")?.addEventListener("click", () => this.play(this.index - 1));
        document.getElementById("nextVideo")?.addEventListener("click", () => this.play(this.index + 1));
    }
    play(index){
        if (index < 0 || index >= this.filtered.length) return;
        const video = this.filtered[index], player = document.getElementById("videoPlayer"), modal = document.getElementById("videoPlayerModal");
        const videoUrl = this.safeMedia(video._safeVideoUrl || video.videoUrl || video.video_url);
        if (!player || !modal || !videoUrl) return;
        this.index = index;
        player.src = videoUrl;
        player.poster = this.safeMedia(video._safeThumbnailUrl || video.thumbnailUrl || video.thumbnail_url || video.thumbnail || video.posterUrl || "");
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
        const reportButton = document.getElementById("videoReportBtn");
        const viewerUid = window.hshsAuthUser && window.hshsAuthUser.uid;
        if (reportButton) {
            reportButton.hidden = !(viewerUid && video.id && video.authorId && String(viewerUid) !== String(video.authorId));
            reportButton.setAttribute("data-report-table", video.table || "videos");
            reportButton.setAttribute("data-report-id", String(video.id || ""));
            reportButton.setAttribute("data-report-author", String(video.authorId || ""));
        }
        player.play().catch(()=>{});
        this.updateViews(video);
    }
    async updateViews(video){
        if (!video?.id || !window.HshsMediaCards) return;
        const saved = await window.HshsMediaCards.incrementViews(video.id);
        if (saved) video.views = (+video.views || 0) + 1;
    }
    score(v){ return ((+v.likes||0)+(+v.comments||0))*4 + (+v.views||0); }
    date(v){ if (!v) return 0; if (typeof v.toMillis === "function") return v.toMillis(); if (v.seconds) return v.seconds * 1000; const n = new Date(v).getTime(); return Number.isFinite(n) ? n : 0; }
    ago(v){
        if (window.HshsMediaCards && window.HshsMediaCards.timeAgo) return window.HshsMediaCards.timeAgo(v);
        const n = this.date(v); if (!n) return "recently";
        const sec = Math.max(0, (Date.now() - n) / 1000);
        if (sec < 60) return "just now";
        if (sec < 3600) return Math.floor(sec / 60) + "m";
        if (sec < 86400) return Math.floor(sec / 3600) + "h";
        if (sec < 604800) return Math.floor(sec / 86400) + "d";
        return new Date(n).toLocaleDateString();
    }
    time(v){ if (!Number.isFinite(v)) return "0:00"; const s = Math.max(0, Math.floor(v)); return Math.floor(s/60) + ":" + String(s%60).padStart(2,"0"); }
    num(v){ return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(+v || 0); }
    label(v){ return String(v || "").replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()); }
    escape(v){ return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c])); }
    attr(v){ return this.escape(v); }
    destroy(){
        try { if (this.previewCleanups) this.previewCleanups.forEach(fn => { try { fn(); } catch (_) {} }); this.previewCleanups = []; } catch (_) {}
        try { if (this.previewObserver) { this.previewObserver.disconnect(); this.previewObserver = null; } } catch (_) {}
        try { if (this._keyHandler) { document.removeEventListener("keydown", this._keyHandler); this._keyHandler = null; } } catch (_) {}
        try { this.closePlayer(); } catch (_) {}
    }
}
function startVideos() {
  if (!document.getElementById("videosContainer")) return;
  try { if (window.__hshsVideosPage && typeof window.__hshsVideosPage.destroy === "function") window.__hshsVideosPage.destroy(); } catch (e) {}
  window.__hshsVideosPage = new VideosPage();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startVideos); else startVideos();
document.addEventListener("hshs:page", startVideos);
window.startVideos = startVideos;
export { VideosPage };
