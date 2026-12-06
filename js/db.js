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
        const user = auth?.currentUser;
        if (!user || user.isAnonymous) {
            throw new Error("Sign in with your HSHS account before publishing.");
        }
        let profile = window.hshsProfile || null;
        if (!profile) {
            try { profile = JSON.parse(localStorage.getItem("userProfile") || "null"); } catch (e) {}
        }
        const name = String(
            (profile && (profile.fullName || profile.name)) ||
            user.displayName ||
            "HSHS Student"
        ).trim().slice(0, 80) || "HSHS Student";
        return { authorId: user.uid, author: name };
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
        } catch (error) {
            console.warn("getEvents", error);
            return [];
        }
    }

    async getUpcomingEvents(limitCount = 2) {
        try {
            // Use the visitor's local calendar date; UTC can shift the cutoff near midnight.
            const now = new Date();
            const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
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
                class_tag: null,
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
                author: meta.author,
                author_id: meta.authorId,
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
            const { data: row, error } = await supabaseSocial.from("posts").insert(payload).select().single();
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
                class_tag: null,
                image: data.image || data.imageUrl || "",
                image_url: data.imageUrl || data.image || "",
                thumbnail_url: data.thumbnailUrl || data.imageUrl || data.image || "",
                media_key: data.mediaKey || "",
                processed_key: data.processedKey || data.processed_key || null,
                media_provider: data.mediaProvider || "cloudflare-r2",
                width: Number.isInteger(data.width) && data.width > 0 ? data.width : null,
                height: Number.isInteger(data.height) && data.height > 0 ? data.height : null,
                author: meta.author,
                author_id: meta.authorId,
                likes: 0,
                views: 0,
                comments: 0
            };
            if (data.altText || data.alt_text) payload.alt_text = String(data.altText || data.alt_text).slice(0, 150);
            if (data.eventId || data.event_id) payload.event_id = data.eventId || data.event_id;
            const { data: row, error } = await supabaseSocial.from("photos").insert(payload).select().single();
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
                class_tag: null,
                image: videoData.image || videoData.thumbnailUrl || videoData.imageUrl || "",
                image_url: videoData.imageUrl || videoData.image || "",
                thumbnail_url: videoData.thumbnailUrl || videoData.imageUrl || videoData.image || "",
                video_url: videoData.videoUrl || videoData.image || "",
                media_key: videoData.mediaKey || "",
                media_provider: videoData.mediaProvider || "cloudflare-r2",
                width: Number.isInteger(videoData.width) && videoData.width > 0 ? videoData.width : null,
                height: Number.isInteger(videoData.height) && videoData.height > 0 ? videoData.height : null,
                duration: videoData.duration || "",
                author: meta.author,
                author_id: meta.authorId,
                likes: 0,
                views: 0,
                comments: 0,
                shares: 0,
                featured: !!videoData.featured
            };
            if (videoData.posterKey || videoData.poster_key) payload.poster_key = videoData.posterKey || videoData.poster_key;
            if (videoData.altText || videoData.alt_text) payload.alt_text = String(videoData.altText || videoData.alt_text).slice(0, 150);
            if (videoData.eventId || videoData.event_id) payload.event_id = videoData.eventId || videoData.event_id;
            const { data: row, error } = await supabaseSocial.from("videos").insert(payload).select().single();
            if (error) throw error;
            return this.normalizeItem(row);
        } catch (error) {
            console.error("createVideo failed:", error);
            throw error;
        }
    }

    async getAnalytics() {
        try {
            const tables = ["posts", "photos", "videos"];
            const pageSize = 500;
            const results = await Promise.all(tables.map(async table => {
                let countQuery = supabase.from(table).select("id", { count: "exact", head: true });
                if (table === "posts") countQuery = countQuery.eq("status", "published");
                if (table === "photos" || table === "videos") {
                    countQuery = countQuery.or("status.is.null,status.eq.published");
                }
                const countResult = await countQuery;
                if (countResult.error) throw countResult.error;

                // Page through every eligible row so Supabase's response-row cap cannot
                // silently truncate the homepage's aggregate likes total.
                let offset = 0;
                let totalLikes = 0;
                while (true) {
                    let likesQuery = supabase.from(table)
                        .select("id,likes")
                        .order("id", { ascending: true })
                        .range(offset, offset + pageSize - 1);
                    if (table === "posts") likesQuery = likesQuery.eq("status", "published");
                    if (table === "photos" || table === "videos") {
                        likesQuery = likesQuery.or("status.is.null,status.eq.published");
                    }
                    const likesResult = await likesQuery;
                    if (likesResult.error) {
                        // Keep primary content counts even if the optional likes aggregate fails.
                        console.warn("[HSHS] Likes analytics unavailable for " + table + ":", likesResult.error);
                        totalLikes = 0;
                        break;
                    }
                    const rows = likesResult.data || [];
                    totalLikes += rows.reduce((sum, row) => sum + (Number(row.likes) || 0), 0);
                    if (rows.length < pageSize) break;
                    offset += pageSize;
                }
                return { count: countResult.count || 0, likes: totalLikes };
            }));
            // Public campus glance: count registered students without requiring the viewer to be signed in.
            // Try social client first, then the main client, so RLS on either path can still succeed.
            let totalStudents = null;
            try {
                const clients = [supabaseSocial, supabase].filter(Boolean);
                for (const client of clients) {
                    const usersResult = await client.from("users").select("firebase_uid", { count: "exact", head: true });
                    if (!usersResult.error) {
                        totalStudents = Number(usersResult.count || 0);
                        break;
                    }
                    console.warn("[HSHS] Student count query blocked:", usersResult.error && usersResult.error.message || usersResult.error);
                }
            } catch (studentError) {
                console.warn("[HSHS] Student count unavailable:", studentError && studentError.message || studentError);
            }
            return {
                ok: true,
                totalPosts: results[0].count,
                totalPhotos: results[1].count,
                totalVideos: results[2].count,
                totalLikes: results.reduce((sum, item) => sum + item.likes, 0),
                totalStudents: totalStudents
            };
        } catch (error) {
            console.warn("[HSHS] Analytics query unavailable:", error);
            return { ok: false, totalPosts: null, totalPhotos: null, totalVideos: null, totalLikes: null, totalStudents: null };
        }
    }

    async getAuthenticatedUid() {
        const user = auth?.currentUser;
        return user && !user.isAnonymous ? user.uid : null;
    }

    async createContentReport(itemTable, itemId, reason, note = "") {
        const uid = await this.getAuthenticatedUid();
        if (!uid) throw new Error("Sign in to report content.");
        const payload = {
            reporter_id: uid,
            item_table: String(itemTable || "").slice(0, 40),
            item_id: String(itemId || "").slice(0, 80),
            reason: String(reason || "other").slice(0, 80),
            note: String(note || "").slice(0, 500)
        };
        const { data, error } = await supabaseSocial.from("content_reports").insert(payload).select().single();
        if (error) throw error;
        return data;
    }

    async toggleFollow(creatorId) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) throw new Error("Sign in to follow creators.");
        const creator = String(creatorId || "");
        if (!creator || creator === uid) return { ok: false, error: "Invalid creator" };
        const existing = await supabaseSocial.from("follows")
            .select("id")
            .eq("follower_id", uid)
            .eq("creator_id", creator)
            .maybeSingle();
        if (existing.error) return { ok: false, error: existing.error.message };
        if (existing.data) {
            const removed = await supabaseSocial.from("follows").delete().eq("id", existing.data.id);
            if (removed.error) return { ok: false, error: removed.error.message };
            return { ok: true, following: false };
        }
        const added = await supabaseSocial.from("follows")
            .insert({ follower_id: uid, creator_id: creator });
        if (added.error) return { ok: false, error: added.error.message };
        return { ok: true, following: true };
    }

    async hydrateComments(rows = []) {
        const comments = Array.isArray(rows) ? rows : [];
        const uids = Array.from(new Set(comments.map(row => String(row.author_id || "")).filter(Boolean)));
        if (!uids.length) return comments.map(row => ({ ...row, author_avatar: null, author_username: null }));
        try {
            const { data: profiles, error } = await supabaseSocial.from("users")
                .select("firebase_uid,full_name,username,photo_url")
                .in("firebase_uid", uids);
            if (error) throw error;
            const byUid = new Map((profiles || []).map(profile => [String(profile.firebase_uid), profile]));
            return comments.map(row => {
                const profile = byUid.get(String(row.author_id || ""));
                return {
                    ...row,
                    author: (profile && (profile.full_name || profile.username)) || row.author || "HSHS Student",
                    author_username: profile && profile.username ? profile.username : null,
                    author_avatar: profile && profile.photo_url ? profile.photo_url : null
                };
            });
        } catch (error) {
            console.warn("hydrateComments", error);
            return comments.map(row => ({ ...row, author_avatar: null, author_username: null }));
        }
    }
}

const db = new Database();
export default db;
