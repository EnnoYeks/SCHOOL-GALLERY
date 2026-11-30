// ============================================
// HSHS WORLD — DATABASE LAYER
// Supabase (posts, photos, videos, events)
// Firebase Auth + Cloudflare R2 stay as-is
// ============================================

import { supabase, supabaseSocial, auth } from "./config.js";

const HSHS_R2_PUBLIC_BASE = "https://pub-cf880c90c5ff4ca697baac59284a6024.r2.dev";

function validateMediaInput(data) {
    const fields = [
        ["image", data.image],
        ["imageUrl", data.imageUrl],
        ["thumbnailUrl", data.thumbnailUrl],
        ["videoUrl", data.videoUrl]
    ];
    for (const [field, value] of fields) {
        const ref = String(value || "").trim();
        if (!ref) continue;
        if (/^(blob:|data:)/i.test(ref)) {
            throw new Error(field + " must be uploaded to Cloudflare R2 before it can be saved.");
        }
        if (/^https?:\/\//i.test(ref)) {
            if (!ref.startsWith(HSHS_R2_PUBLIC_BASE + "/")) {
                throw new Error(field + " must use the HSHS Cloudflare R2 public URL.");
            }
            continue;
        }
        if (/^\/assets\/[a-z0-9._/-]+$/i.test(ref) && !ref.includes("..")) continue;
        throw new Error(field + " must be an R2 public URL or a local /assets/ path.");
    }
    const key = String(data.mediaKey || data.media_key || "").trim();
    if (key && (/^(blob:|data:|https?:)/i.test(key) || key.startsWith("/") || key.includes(".."))) {
        throw new Error("mediaKey must be a relative Cloudflare R2 object key.");
    }
    const provider = data.mediaProvider || data.media_provider;
    if (key && provider && provider !== "cloudflare-r2") {
        throw new Error("Only Cloudflare R2 media keys can be persisted.");
    }
}

class Database {
    constructor() {
        console.log("[HSHS] Supabase database initialized");
    }

    async getCurrentUserId() {
        if (auth?.currentUser) return auth.currentUser.uid;
        let id = localStorage.getItem("guestId");
        if (!id) {
            id = "guest-" + Math.random().toString(36).substring(2);
            localStorage.setItem("guestId", id);
        }
        return id;
    }

    async getAuthorMeta() {
        const uid = await this.getCurrentUserId();
        let name = "Campus student";
        try {
            if (window.HshsStore && typeof window.HshsStore.currentUser === "function") {
                const u = window.HshsStore.currentUser();
                if (u && u.name) name = u.name;
            }
        } catch (e) {}
        return { authorId: uid, author: name };
    }

    normalizeItem(item) {
        if (!item) return item;
        return {
            ...item,
            likes: item.likes ?? 0,
            views: item.views ?? 0,
            comments: item.comments ?? 0,
            shares: item.shares ?? 0,
            hasLikesCount: item.likes != null || item.likesCount != null,
            hasViewsCount: item.views != null || item.viewsCount != null,
            hasCommentsCount: item.comments != null || item.commentsCount != null,
            hasSharesCount: item.shares != null || item.sharesCount != null,
            image: item.image || item.image_url || item.thumbnail_url || "",
            imageUrl: item.image_url || item.image || "",
            thumbnailUrl: item.thumbnail_url || item.image_url || item.image || "",
            videoUrl: item.video_url || item.videoUrl || item.media_url || item.mediaUrl || "",
            width: item.width || null,
            height: item.height || null,
            duration: item.duration || null,
            posterKey: item.poster_key || item.posterKey || "",
            processedKey: item.processed_key || item.processedKey || "",
            previewKey: item.preview_key || item.previewKey || "",
            blurData: item.blur_data || item.blurData || "",
            dominantColor: item.dominant_color || item.dominantColor || "",
            trendingScore: item.trending_score || item.trendingScore || 0,
            authorId: item.author_id || item.authorId,
            mediaKey: item.media_key || item.mediaKey,
            mediaProvider: item.media_provider || item.mediaProvider,
            featuredAt: item.featured_at || item.featuredAt
        };
    }

    async queryTable(table, limitValue = 10, offset = 0, extra = {}) {
        try {
            let q = supabase
                .from(table)
                .select("*")
                .order("created_at", { ascending: false })
                .range(offset, offset + limitValue - 1);
            if (table === "posts") q = q.eq("status", "published");
            if (table === "photos" || table === "videos") q = q.or("status.is.null,status.eq.published");
            if (extra.eq) Object.entries(extra.eq).forEach(([k, v]) => q = q.eq(k, v));
            const { data, error } = await q;
            if (error) throw error;
            return (data || []).map(row => this.normalizeItem(row));
        } catch (error) {
            var msg = (error && (error.message || error.details || error.hint)) || String(error);
            console.error("[HSHS] Supabase query failed on table '" + table + "':", msg, error);
            throw error;
        }
    }

    async getPosts(limitCount = 10, offset = 0) {
        return this.queryTable("posts", limitCount, offset);
    }
    async getPhotos(limitCount = 20, offset = 0) {
        return this.queryTable("photos", limitCount, offset);
    }
    async getVideos(limitCount = 12, offset = 0) {
        return this.queryTable("videos", limitCount, offset);
    }

    async getFeatured(limitCount = 4) {
        try {
            const tables = ["posts", "photos", "videos"];
            const results = await Promise.all(tables.map(async (table) => {
                let q = supabase
                    .from(table)
                    .select("*")
                    .eq("featured", true)
                    .order("featured_at", { ascending: false })
                    .limit(limitCount);
                if (table === "posts") q = q.eq("status", "published");
                if (table === "photos" || table === "videos") q = q.or("status.is.null,status.eq.published");
                const { data } = await q;
                return (data || []).map(row => this.normalizeItem({ ...row, type: table === "videos" ? "video" : (row.type || "photo") }));
            }));
            const all = results.flat();
            all.sort((a, b) => {
                const at = a.featuredAt ? new Date(a.featuredAt).getTime() : 0;
                const bt = b.featuredAt ? new Date(b.featuredAt).getTime() : 0;
                return bt - at;
            });
            return all.slice(0, limitCount);
        } catch (e) {
            console.warn("getFeatured", e);
            return [];
        }
    }

    async getEvents(limitCount = 60) {
        try {
            const { data, error } = await supabase
                .from("events")
                .select("*")
                .order("date", { ascending: false })
                .limit(limitCount);
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.warn("getEvents", e);
            return [];
        }
    }

    async getUpcomingEvents(limitCount = 2) {
        try {
            const today = new Date().toISOString().slice(0, 10);
            const { data, error } = await supabase
                .from("events")
                .select("*")
                .gte("date", today)
                .order("date", { ascending: true })
                .limit(limitCount);
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.warn("getUpcomingEvents", e);
            return [];
        }
    }

    requireStoredMedia(data, required) {
        const url = String((data && (data.imageUrl || data.image || data.videoUrl || data.thumbnailUrl)) || "");
        const key = String((data && (data.mediaKey || data.media_key)) || "");
        const provider = String((data && (data.mediaProvider || data.media_provider)) || "");
        const hasMedia = !!(url || key);
        if (!required && !hasMedia) return;
        if (url.indexOf("data:") === 0 || url.indexOf("blob:") === 0) {
            throw new Error("Refusing to save a local file. R2 must accept it first.");
        }
        if (provider !== "cloudflare-r2" || !key) {
            throw new Error("Refusing to save until Cloudflare R2 accepts the file.");
        }
    }

    async createPost(data) {
        validateMediaInput(data);
        try {
            this.requireStoredMedia(data, false);
            const meta = await this.getAuthorMeta();
            const payload = {
                type: data.type || "photo",
                title: String(data.title || "Untitled moment").slice(0, 200),
                description: String(data.description || data.caption || "").slice(0, 2000),
                category: data.category || "events",
                class_tag: data.omitClassTag ? null : (data.classTag || "Campus"),
                image: data.image || data.imageUrl || "",
                image_url: data.imageUrl || data.image || "",
                thumbnail_url: data.thumbnailUrl || data.imageUrl || data.image || "",
                media_key: data.mediaKey || "",
                processed_key: data.processedKey || data.processed_key || null,
                media_provider: data.mediaProvider || "cloudflare-r2",
                width: Number.isInteger(data.width) && data.width > 0 ? data.width : null,
                height: Number.isInteger(data.height) && data.height > 0 ? data.height : null,
                destinations: Array.isArray(data.destinations) ? data.destinations : ["gallery"],
                sound_id: data.soundId || null,
                filter: data.filter || null,
                author: data.author || meta.author,
                author_id: data.authorId || meta.authorId,
                likes: 0,
                views: 0,
                comments: 0,
                shares: 0,
                status: "published",
                is_official: false,
                author_role: "user"
            };
            if (data.altText || data.alt_text) payload.alt_text = String(data.altText || data.alt_text).slice(0, 150);
            if (data.eventId || data.event_id) payload.event_id = data.eventId || data.event_id;
            const { data: row, error } = await supabase.from("posts").insert(payload).select().single();
            if (error) throw error;
            return this.normalizeItem(row);
        } catch (error) {
            console.error("createPost failed:", error);
            throw error;
        }
    }

    async createPhoto(data) {
        validateMediaInput(data);
        try {
            this.requireStoredMedia(data, true);
            const meta = await this.getAuthorMeta();
            const payload = {
                title: String(data.title || "Photo").slice(0, 200),
                description: String(data.description || "").slice(0, 2000),
                category: data.category || "events",
                class_tag: data.omitClassTag ? null : (data.classTag || "Campus"),
                image: data.image || data.imageUrl || "",
                image_url: data.imageUrl || data.image || "",
                thumbnail_url: data.thumbnailUrl || data.imageUrl || data.image || "",
                media_key: data.mediaKey || "",
                processed_key: data.processedKey || data.processed_key || null,
                media_provider: data.mediaProvider || "cloudflare-r2",
                width: Number.isInteger(data.width) && data.width > 0 ? data.width : null,
                height: Number.isInteger(data.height) && data.height > 0 ? data.height : null,
                author: data.author || meta.author,
                author_id: data.authorId || meta.authorId,
                likes: 0,
                views: 0,
                comments: 0
            };
            if (data.altText || data.alt_text) payload.alt_text = String(data.altText || data.alt_text).slice(0, 150);
            if (data.eventId || data.event_id) payload.event_id = data.eventId || data.event_id;
            const { data: row, error } = await supabase.from("photos").insert(payload).select().single();
            if (error) throw error;
            return this.normalizeItem(row);
        } catch (error) {
            console.error("createPhoto failed:", error);
            throw error;
        }
    }

    async createVideo(videoData) {
        validateMediaInput(videoData);
        try {
            this.requireStoredMedia(videoData, true);
            const meta = await this.getAuthorMeta();
            const payload = {
                title: String(videoData.title || "Video").slice(0, 200),
                description: String(videoData.description || "").slice(0, 2000),
                category: videoData.category || "events",
                class_tag: videoData.omitClassTag ? null : (videoData.classTag || "Campus"),
                image: videoData.image || videoData.thumbnailUrl || videoData.imageUrl || "",
                image_url: videoData.imageUrl || videoData.image || "",
                thumbnail_url: videoData.thumbnailUrl || videoData.imageUrl || videoData.image || "",
                video_url: videoData.videoUrl || videoData.image || "",
                media_key: videoData.mediaKey || "",
                media_provider: videoData.mediaProvider || "cloudflare-r2",
                width: Number.isInteger(videoData.width) && videoData.width > 0 ? videoData.width : null,
                height: Number.isInteger(videoData.height) && videoData.height > 0 ? videoData.height : null,
                duration: videoData.duration || "",
                author: videoData.author || meta.author,
                author_id: videoData.authorId || meta.authorId,
                likes: 0,
                views: 0,
                comments: 0,
                shares: 0,
                featured: !!videoData.featured
            };
            if (videoData.posterKey || videoData.poster_key) payload.poster_key = videoData.posterKey || videoData.poster_key;
            if (videoData.altText || videoData.alt_text) payload.alt_text = String(videoData.altText || videoData.alt_text).slice(0, 150);
            if (videoData.eventId || videoData.event_id) payload.event_id = videoData.eventId || videoData.event_id;
            const { data: row, error } = await supabase.from("videos").insert(payload).select().single();
            if (error) throw error;
            return this.normalizeItem(row);
        } catch (error) {
            console.error("createVideo failed:", error);
            throw error;
        }
    }

    async getAnalytics() {
        try {
            const [posts, photos, videos] = await Promise.all([
                supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
                supabase.from("photos").select("id", { count: "exact", head: true }),
                supabase.from("videos").select("id", { count: "exact", head: true })
            ]);
            return {
                totalPosts: posts.count || 0,
                totalPhotos: photos.count || 0,
                totalVideos: videos.count || 0
            };
        } catch (error) {
            return { totalPosts: 0, totalPhotos: 0, totalVideos: 0 };
        }
    }

    async getAuthenticatedUid() {
        const user = auth?.currentUser;
        return user && !user.isAnonymous ? user.uid : null;
    }

    async createContentReport(itemTable, itemId, reason, note = "") {
        const uid = await this.getAuthenticatedUid();
        if (!uid) throw new Error("Sign in to report content.");
        if (!["posts", "photos", "videos"].includes(itemTable) || !itemId) throw new Error("Invalid content item.");
        if (!["inappropriate", "bullying", "private_info", "spam", "other"].includes(reason)) throw new Error("Choose a report reason.");
        const payload = { item_table: itemTable, item_id: itemId, reporter_id: uid, reason, note: String(note || "").trim().slice(0, 300) || null };
        const { error } = await supabaseSocial.from("content_reports").insert(payload);
        if (error && error.code === "23505") return { ok: true, duplicate: true };
        if (error) throw error;
        return { ok: true, duplicate: false };
    }

    async getVideoSocial(videoIds = []) {
        const ids = Array.from(new Set((videoIds || []).filter(Boolean).map(String)));
        const result = {
            currentUserId: await this.getAuthenticatedUid(),
            likeCounts: {},
            commentCounts: {},
            likedIds: [],
            followedCreatorIds: []
        };
        if (!ids.length) return result;

        const [likesResult, commentsResult, followsResult] = await Promise.all([
            supabaseSocial.from("likes").select("item_id,user_id").eq("type", "video").in("item_id", ids),
            supabaseSocial.from("comments").select("post_id").eq("collection", "videos").in("post_id", ids),
            result.currentUserId
                ? supabaseSocial.from("video_follows").select("creator_id").eq("follower_id", result.currentUserId)
                : Promise.resolve({ data: [], error: null })
        ]);

        if (likesResult.error) throw likesResult.error;
        if (commentsResult.error) throw commentsResult.error;
        if (followsResult.error) console.warn("[HSHS] Video follows are not ready:", followsResult.error.message);

        (likesResult.data || []).forEach(row => {
            const id = String(row.item_id);
            result.likeCounts[id] = (result.likeCounts[id] || 0) + 1;
            if (result.currentUserId && row.user_id === result.currentUserId) result.likedIds.push(id);
        });
        (commentsResult.data || []).forEach(row => {
            const id = String(row.post_id);
            result.commentCounts[id] = (result.commentCounts[id] || 0) + 1;
        });
        (followsResult.data || []).forEach(row => {
            if (row.creator_id) result.followedCreatorIds.push(String(row.creator_id));
        });
        return result;
    }

    async toggleVideoLike(videoId) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, requiresAuth: true, error: "Sign in to like videos." };
        const id = String(videoId || "");
        if (!id) return { ok: false, error: "Missing video ID." };

        const existing = await supabaseSocial.from("likes")
            .select("id")
            .eq("item_id", id)
            .eq("user_id", uid)
            .eq("type", "video")
            .maybeSingle();
        if (existing.error) return { ok: false, error: existing.error.message };

        if (existing.data) {
            const removed = await supabaseSocial.from("likes").delete().eq("id", existing.data.id);
            if (removed.error) return { ok: false, error: removed.error.message };
            return { ok: true, liked: false };
        }

        const added = await supabaseSocial.from("likes")
            .insert({ item_id: id, user_id: uid, type: "video" })
            .select("id")
            .single();
        if (added.error) return { ok: false, error: added.error.message };
        return { ok: true, liked: true };
    }

    async toggleVideoFollow(creatorId) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, requiresAuth: true, error: "Sign in to follow creators." };
        const creator = String(creatorId || "");
        if (!creator || creator === uid) return { ok: false, error: "Invalid creator." };

        const existing = await supabaseSocial.from("video_follows")
            .select("creator_id")
            .eq("follower_id", uid)
            .eq("creator_id", creator)
            .maybeSingle();
        if (existing.error) return { ok: false, error: existing.error.message };

        if (existing.data) {
            const removed = await supabaseSocial.from("video_follows")
                .delete()
                .eq("follower_id", uid)
                .eq("creator_id", creator);
            if (removed.error) return { ok: false, error: removed.error.message };
            return { ok: true, following: false };
        }

        const added = await supabaseSocial.from("video_follows")
            .insert({ follower_id: uid, creator_id: creator });
        if (added.error) return { ok: false, error: added.error.message };
        return { ok: true, following: true };
    }

    async getVideoComments(videoId) {
        const { data, error } = await supabaseSocial.from("comments")
            .select("id,post_id,text,author,author_id,created_at")
            .eq("post_id", String(videoId))
            .eq("collection", "videos")
            .order("created_at", { ascending: true })
            .limit(100);
        if (error) throw error;
        return data || [];
    }

    async addVideoComment(videoId, commentText) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, requiresAuth: true, error: "Sign in to comment." };
        const text = String(commentText || "").trim().slice(0, 240);
        if (!text) return { ok: false, error: "Write a comment first." };

        const user = auth.currentUser;
        const profile = window.hshsProfile || {};
        const author = profile.fullName || profile.name || user.displayName ||
            (user.email ? user.email.split("@")[0] : "HSHS Student");
        const { data, error } = await supabaseSocial.from("comments").insert({
            post_id: String(videoId),
            collection: "videos",
            text,
            author: String(author).slice(0, 80),
            author_id: uid
        }).select("id,post_id,text,author,author_id,created_at").single();
        if (error) return { ok: false, error: error.message };
        return { ok: true, comment: data };
    }

    async getById() { return null; }
    async deletePost() { return false; }
    async deleteVideo() { return false; }
    async getComments() { return []; }
    async createComment() { return null; }
    async addLike() { return false; }
    async listChats() { return []; }
    watchChats() { return function () {}; }
    async upsertChat() { return false; }
    async listMessages() { return []; }
    async sendMessage() { return null; }
    async updateMessage() { return false; }
    watchMessages() { return function () {}; }
    realUid() { return ""; }
    followDocId(a, b) { return String(a) + "_" + String(b); }
    shapeUser(id, raw) { return { id, uid: id, ...(raw || {}) }; }
}

const db = new Database();
window.db = db;
export { db };
export default db;
