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

    async search(query, kind = "all") {
        const raw = String(query == null ? "" : query).trim();
        if (raw.length < 2) return [];
        const safe = raw.replace(/[%,_]/g, char => "\\" + char).replace(/,/g, "\\,");
        const pattern = "%" + safe + "%";
        const mediaKinds = kind === "all" ? ["posts", "photos", "videos"] :
            (["posts", "photos", "videos"].includes(kind) ? [kind] : []);
        const tasks = mediaKinds.map(async table => {
            let q = supabase.from(table).select("*")
                .or("title.ilike." + pattern + ",description.ilike." + pattern + ",caption.ilike." + pattern)
                .order("created_at", { ascending: false }).limit(20);
            if (table === "posts") q = q.eq("status", "published");
            else q = q.or("status.is.null,status.eq.published").or("title.ilike." + pattern + ",description.ilike." + pattern + ",caption.ilike." + pattern);
            const { data, error } = await q;
            if (error) throw error;
            return (data || []).map(row => ({
                kind: table === "videos" ? "video" : table === "photos" ? "photo" : (String(row.type || "").toLowerCase().includes("video") ? "video" : "post"),
                title: row.title || row.caption || row.description || "Untitled",
                username: row.author_username || row.username || row.author || "",
                uid: row.author_id || row.authorId || "",
                category: row.category || table.replace(/s$/, ""),
                image: row.image_url || row.image || row.thumbnail_url || row.thumbnailUrl || "",
                id: row.id
            }));
        });
        if (kind === "all" || kind === "users" || kind === "user") {
            tasks.push((async () => {
                const { data, error } = await supabaseSocial.from("users").select("id,firebase_uid,full_name,username,photo_url")
                    .or("full_name.ilike." + pattern + ",username.ilike." + pattern)
                    .limit(20);
                if (error) throw error;
                return (data || []).map(row => ({
                    kind: "user", title: row.full_name || row.username || "Student",
                    username: row.username || "", uid: row.firebase_uid || row.id || "",
                    category: "account", image: row.photo_url || "", id: row.id
                }));
            })());
        }
        const settled = await Promise.allSettled(tasks);
        return settled.filter(item => item.status === "fulfilled").flatMap(item => item.value);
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
            let totalStudents = null;
            try {
                const uid = await this.getAuthenticatedUid();
                if (uid) {
                    const usersResult = await supabaseSocial.from("users").select("firebase_uid", { count: "exact", head: true });
                    if (!usersResult.error) totalStudents = Number(usersResult.count || 0);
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

        const [likesResult, commentCounts, followsResult] = await Promise.all([
            supabaseSocial.from("likes").select("item_id,user_id").eq("type", "video").in("item_id", ids),
            this.getCommentCounts("videos", ids).catch(async error => {
                // Keep the feed readable before the secure comments migration is installed.
                const fallback = await supabaseSocial.from("comments").select("post_id")
                    .eq("collection", "videos").in("post_id", ids);
                if (fallback.error) throw error;
                const counts = {};
                (fallback.data || []).forEach(row => {
                    const id = String(row.post_id);
                    counts[id] = (counts[id] || 0) + 1;
                });
                return counts;
            }),
            result.currentUserId
                ? supabaseSocial.from("video_follows").select("creator_id").eq("follower_id", result.currentUserId)
                : Promise.resolve({ data: [], error: null })
        ]);

        if (likesResult.error) throw likesResult.error;
        if (followsResult.error) console.warn("[HSHS] Video follows are not ready:", followsResult.error.message);

        (likesResult.data || []).forEach(row => {
            const id = String(row.item_id);
            result.likeCounts[id] = (result.likeCounts[id] || 0) + 1;
            if (result.currentUserId && row.user_id === result.currentUserId) result.likedIds.push(id);
        });
        Object.assign(result.commentCounts, commentCounts || {});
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
            console.warn("[HSHS] Comment profile details unavailable:", error && error.message);
            return comments.map(row => ({ ...row, author_avatar: null, author_username: null }));
        }
    }

    async getCommentCounts(collection, itemIds = []) {
        const allowed = ["posts", "photos", "videos"];
        const table = String(collection || "").trim().toLowerCase();
        const ids = Array.from(new Set((itemIds || []).filter(Boolean).map(String)));
        if (!allowed.includes(table)) throw new Error("Invalid comment collection.");
        const counts = {};
        if (!ids.length) return counts;
        const { data, error } = await supabaseSocial.rpc("hshs_comment_counts", {
            p_collection: table,
            p_post_ids: ids
        });
        if (error) throw error;
        (data || []).forEach(row => { counts[String(row.post_id)] = Number(row.comment_count || 0); });
        ids.forEach(id => { if (counts[id] == null) counts[id] = 0; });
        return counts;
    }

    async getComments(collection, itemId) {
        const table = String(collection || "").trim().toLowerCase();
        const id = String(itemId || "").trim();
        if (!["posts", "photos", "videos"].includes(table)) throw new Error("Invalid comment collection.");
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
            throw new Error("This item does not have a valid published media ID.");
        }
        const { data, error } = await supabaseSocial.from("comments")
            .select("id,post_id,collection,text,author,author_id,created_at")
            .eq("post_id", id)
            .eq("collection", table)
            .order("created_at", { ascending: true })
            .limit(100);
        if (error) throw error;
        return this.hydrateComments(data || []);
    }

    async addComment(collection, itemId, commentText) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, requiresAuth: true, error: "Sign in to comment." };
        const table = String(collection || "").trim().toLowerCase();
        const id = String(itemId || "").trim();
        const text = String(commentText == null ? "" : commentText).trim();
        if (!["posts", "photos", "videos"].includes(table)) return { ok: false, error: "Invalid comment destination." };
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
            return { ok: false, error: "This item is not available for comments yet." };
        }
        if (!text) return { ok: false, error: "Write a comment first." };
        if (text.length > 240) return { ok: false, error: "Comments must be 240 characters or fewer." };

        // Fail closed until the secure database migration exists. This prevents preview builds
        // from writing into the live project's older unrestricted comments policy.
        const readiness = await supabaseSocial.rpc("hshs_comment_counts", {
            p_collection: table,
            p_post_ids: [id]
        });
        if (readiness.error) {
            return { ok: false, requiresMigration: true, error: "Secure comments setup is not installed yet. No comment was posted." };
        }

        // The database trigger derives author_id and author from the verified Firebase token/profile.
        const { data, error } = await supabaseSocial.from("comments").insert({
            post_id: id,
            collection: table,
            text
        }).select("id,post_id,collection,text,author,author_id,created_at").single();
        if (error) return { ok: false, error: error.message || "Comment could not be saved." };
        const [comment] = await this.hydrateComments([data]);
        return { ok: true, comment };
    }

    async deleteComment(collection, commentId) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, requiresAuth: true, error: "Sign in to delete comments." };
        const table = String(collection || "").trim().toLowerCase();
        const id = String(commentId || "").trim();
        if (!["posts", "photos", "videos"].includes(table) || !id) return { ok: false, error: "Invalid comment." };
        const { data, error } = await supabaseSocial.from("comments")
            .delete()
            .eq("id", id)
            .eq("collection", table)
            .select("id")
            .maybeSingle();
        if (error) return { ok: false, error: error.message || "Comment could not be deleted." };
        return { ok: true, deleted: !!data };
    }

    async getVideoComments(videoId) {
        return this.getComments("videos", videoId);
    }

    async addVideoComment(videoId, commentText) {
        return this.addComment("videos", videoId, commentText);
    }

    async getById() { return null; }
    async deletePost() { return false; }
    async deleteVideo() { return false; }
    async createComment(collection, itemId, text) { return this.addComment(collection, itemId, text); }
    async addLike() { return false; }
    async listChats() { return []; }
    watchChats(uid, callback) {
        if (typeof callback === "function") {
            Promise.resolve().then(() => callback([], new Error("Chat backend is not configured.")));
        }
        return function () {};
    }
    async upsertChat() { return false; }
    async listMessages() { return []; }
    async sendMessage() { return null; }
    async updateMessage() { return false; }
    watchMessages(chatId, callback) {
        if (typeof callback === "function") {
            Promise.resolve().then(() => callback([], new Error("Chat backend is not configured.")));
        }
        return function () {};
    }
    realUid() { return ""; }
    followDocId(a, b) { return String(a) + "_" + String(b); }
    shapeUser(id, raw) { return { id, uid: id, ...(raw || {}) }; }
}

const db = new Database();
window.db = db;
document.dispatchEvent(new CustomEvent('hshs:db-ready'));
export { db };
export default db;
