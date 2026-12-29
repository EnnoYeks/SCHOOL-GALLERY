// ============================================
// HSHS WORLD — DATABASE LAYER
// Supabase (posts, photos, videos, events)
// Firebase Auth + Cloudflare R2; publishing writes are Worker-only
// ============================================

import { supabase, supabaseSocial, auth, firestore } from "./config.js";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy, limit, startAt, endAt, serverTimestamp, increment } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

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
        // UI / analytics only. Not an authorization identity.
        // guest-* localStorage values are not accounts. Uploads, comments, likes, follows require a non-anonymous Firebase user.
        if (auth?.currentUser && !auth.currentUser.isAnonymous) return auth.currentUser.uid;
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
        // Bound filter values only. No string concatenation of user input into filter expressions.
        const pattern = `%${raw}%`;
        const mediaKinds = kind === "all" ? ["posts", "photos", "videos"] :
            (["posts", "photos", "videos"].includes(kind) ? [kind] : []);
        const tasks = mediaKinds.map(async table => {
            const columns = ["title", "description"];
            const requests = columns.map(async column => {
                let q = supabase.from(table).select("*").ilike(column, pattern)
                    .order("created_at", { ascending: false }).limit(20);
                if (table === "posts") q = q.eq("status", "published");
                else q = q.or("status.is.null,status.eq.published");
                const { data, error } = await q;
                if (error) throw error;
                return data || [];
            });
            const groups = await Promise.all(requests);
            const unique = new Map();
            groups.flat().forEach(row => { if (row && row.id != null && !unique.has(String(row.id))) unique.set(String(row.id), row); });
            return Array.from(unique.values()).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, 30).map(row => ({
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
                try {
                    const people = await this.searchUsers(raw, 20);
                    return people.map(row => ({
                        kind: "user",
                        title: row.fullName || row.name || row.username || "Student",
                        username: row.username || "",
                        uid: row.uid || "",
                        category: "account",
                        image: row.photoURL || "",
                        id: row.uid || ""
                    }));
                } catch (e) {
                    console.warn("[HSHS] Firestore people search unavailable:", e && e.message || e);
                    return [];
                }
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

    async getMediaByIds(itemIds) {
        const ids = Array.from(new Set((Array.isArray(itemIds) ? itemIds : []).map(id => String(id || "").trim())))
            .filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
            .slice(0, 100);
        if (!ids.length) return [];
        const tables = ["posts", "photos", "videos"];
        const results = await Promise.all(tables.map(async table => {
            let query = supabase.from(table).select("*").in("id", ids);
            if (table === "posts") query = query.or("status.eq.published,and(is_official.eq.true,status.is.null)");
            else query = query.or("status.is.null,status.eq.published");
            const { data, error } = await query;
            if (error) throw error;
            return (data || []).map(row => ({
                ...this.normalizeItem(row),
                type: table === "videos" ? "video" : (table === "photos" ? "photo" : (row.type || "post")),
                _table: table,
                table
            }));
        }));
        return results.flat().sort((a, b) => {
            const time = value => value && typeof value.toMillis === "function" ? value.toMillis() : new Date(value || 0).getTime();
            return time(b.createdAt || b.created_at) - time(a.createdAt || a.created_at);
        });
    }

    async mediaByAuthor(uid, limitCount = 60) {
        const authorId = String(uid || "").trim();
        if (!authorId) return [];
        const take = Math.min(100, Math.max(1, Number(limitCount) || 60));
        const results = await Promise.all([
            this.queryTable("posts", take, 0, { eq: { author_id: authorId } }),
            this.queryTable("photos", take, 0, { eq: { author_id: authorId } }),
            this.queryTable("videos", take, 0, { eq: { author_id: authorId } })
        ]);
        return results.flat().sort((a, b) => {
            const time = value => value && typeof value.toMillis === "function" ? value.toMillis() : Number(value || 0);
            return time(b.createdAt || b.created_at) - time(a.createdAt || a.created_at);
        }).slice(0, take);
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
            throw e;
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

    async createContentReport(table, itemId, reason, note) {
        const user = auth?.currentUser;
        if (!user || user.isAnonymous) throw new Error("Sign in with your HSHS account before reporting content.");
        const allowedTables = ["posts", "photos", "videos"];
        const allowedReasons = ["inappropriate", "bullying", "private_info", "spam", "other"];
        if (!allowedTables.includes(String(table))) throw new Error("Invalid content type.");
        if (!allowedReasons.includes(String(reason))) throw new Error("Choose a valid report reason.");
        const detail = String(note == null ? "" : note).trim();
        if (detail.length > 300) throw new Error("Report notes can be up to 300 characters.");
        const configured = window.__R2 || (window.CONFIG && window.CONFIG.r2) || {};
        const base = String(configured.signUrl || "").replace(/\/sign\/?$/i, "").replace(/\/$/, "");
        if (!base) throw new Error("HSHS reporting service is not configured.");
        const token = await user.getIdToken();
        const response = await fetch(base + "/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
            body: JSON.stringify({ table, id: String(itemId || ""), reason, note: detail })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            const error = new Error(result.error || "Could not send your report (" + response.status + ").");
            if (result.code === "23505") error.code = "23505";
            throw error;
        }
        return result;
    }

    async insertContent(target, payload) {
        const user = auth?.currentUser;
        if (!user || user.isAnonymous) throw new Error("Sign in with your HSHS account before publishing.");
        const configured = window.__R2 || (window.CONFIG && window.CONFIG.r2) || {};
        const base = String(configured.signUrl || "").replace(/\/sign\/?$/i, "").replace(/\/$/, "");
        if (!base) throw new Error("HSHS publishing service is not configured.");
        const token = await user.getIdToken();
        const response = await fetch(base + "/content", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
            body: JSON.stringify({ ...payload, target })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Publishing failed (" + response.status + ").");
        return this.normalizeItem(result);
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
                status: "published"
                // author_id, author_role, is_official, featured are forced server-side.
                // Do not set them from the browser.
            };
            if (data.altText || data.alt_text) payload.alt_text = String(data.altText || data.alt_text).slice(0, 150);
            if (data.eventId || data.event_id) payload.event_id = data.eventId || data.event_id;
            return await this.insertContent("posts", payload);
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
            return await this.insertContent("photos", payload);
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
                shares: 0
                // featured is forced false for non-admin browser inserts.
            };
            if (videoData.posterKey || videoData.poster_key) payload.poster_key = videoData.posterKey || videoData.poster_key;
            if (videoData.altText || videoData.alt_text) payload.alt_text = String(videoData.altText || videoData.alt_text).slice(0, 150);
            if (videoData.eventId || videoData.event_id) payload.event_id = videoData.eventId || videoData.event_id;
            return await this.insertContent("videos", payload);
        } catch (error) {
            console.error("createVideo failed:", error);
            throw error;
        }
    }

    async getCommentCounts(collection, itemIds) {
        const ids = Array.isArray(itemIds) ? itemIds.filter(Boolean) : [];
        if (!ids.length) return {};
        const { data, error } = await supabase.rpc("hshs_comment_counts", {
            p_collection: String(collection || "posts"),
            p_post_ids: ids
        });
        if (error) throw error;
        const counts = {};
        (data || []).forEach(row => { counts[String(row.post_id)] = Number(row.comment_count) || 0; });
        return counts;
    }

    async getComments(collection, itemId) {
        const { data, error } = await supabase.from("comments")
            .select("id,post_id,collection,author_id,author,text,created_at")
            .eq("collection", String(collection || "posts"))
            .eq("post_id", itemId)
            .order("created_at", { ascending: true })
            .limit(100);
        if (error) throw error;
        return data || [];
    }

    async addComment(collection, itemId, commentText) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, error: "Sign in with your HSHS account before commenting." };
        const text = String(commentText == null ? "" : commentText).trim();
        if (!text) return { ok: false, error: "Write a comment first." };
        if (text.length > 240) return { ok: false, error: "Comments can be up to 240 characters." };
        const readiness = await supabaseSocial.rpc("hshs_comment_counts", {
            p_collection: String(collection || "posts"),
            p_post_ids: [itemId]
        });
        if (readiness.error) {
            return { ok: false, error: "Secure comments setup is not installed yet. Please try again later." };
        }
        const { data, error } = await supabaseSocial.from("comments").insert({
            collection: String(collection || "posts"),
            post_id: itemId,
            text: text
        }).select("id,post_id,collection,author_id,author,text,created_at").single();
        if (error) return { ok: false, error: error.message || "Could not post comment." };
        return { ok: true, comment: data };
    }

    async deleteComment(collection, commentId) {
        const uid = await this.getAuthenticatedUid();
        if (!uid) return { ok: false, deleted: false, error: "Sign in with your HSHS account before deleting comments." };
        const { data, error } = await supabaseSocial.from("comments").delete()
            .eq("collection", String(collection || "posts"))
            .eq("id", commentId)
            .select("id")
            .maybeSingle();
        if (error) return { ok: false, deleted: false, error: error.message || "Could not delete comment." };
        return { ok: true, deleted: !!data };
    }

    getVideoComments(videoId) {
        return this.getComments("videos", videoId);
    }

    addVideoComment(videoId, commentText) {
        return this.addComment("videos", videoId, commentText);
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
                    if (table === "photos" || table === "videos") likesQuery = likesQuery.or("status.is.null,status.eq.published");
                    const likesResult = await likesQuery;
                    if (likesResult.error) {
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
            // Use the public_profiles view. Fail soft if blocked.
            let totalStudents = null;
            try {
                const clients = [supabaseSocial, supabase].filter(Boolean);
                for (const client of clients) {
                    const usersResult = await client.from("public_profiles").select("firebase_uid", { count: "exact", head: true });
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

    requireSignedInUser() {
        const user = auth?.currentUser;
        if (!user || user.isAnonymous) throw new Error("Sign in with your HSHS account to continue.");
        if (!firestore) throw new Error("Firebase service is not configured.");
        return user;
    }

    requireChatUser() {
        return this.requireSignedInUser();
    }

    mapPublicProfile(row) {
        if (!row) return null;
        const uid = row.uid || row.firebase_uid || row.id || "";
        const name = row.fullName || row.full_name || row.name || row.username || "HSHS Student";
        const photo = row.photoURL || row.photo_url || row.avatar || "";
        return {
            uid,
            id: uid,
            name,
            fullName: row.fullName || row.full_name || name,
            username: row.username || "",
            photoURL: photo,
            avatar: photo,
            classYear: row.classYear || row.class_year || "Campus",
            house: row.house || "",
            role: row.role || "student"
        };
    }

    async listUsers(limitCount = 12) {
        this.requireChatUser();
        const take = Math.min(200, Math.max(1, Number(limitCount) || 12));
        const snap = await getDocs(query(collection(firestore, "publicProfiles"), orderBy("fullName", "asc"), limit(take)));
        return snap.docs.map(item => this.mapPublicProfile({ uid: item.id, ...(item.data() || {}) })).filter(Boolean);
    }

    async searchUsers(queryText, limitCount = 20) {
        this.requireChatUser();
        const term = String(queryText || "").trim();
        if (term.length < 2) return [];
        const take = Math.min(50, Math.max(1, Number(limitCount) || 20));
        const lower = term.toLowerCase();
        const title = lower.charAt(0).toUpperCase() + lower.slice(1);
        const searches = [
            query(collection(firestore, "publicProfiles"), orderBy("username"), startAt(lower), endAt(lower + "\uf8ff"), limit(take)),
            query(collection(firestore, "publicProfiles"), orderBy("fullName"), startAt(lower), endAt(lower + "\uf8ff"), limit(take))
        ];
        if (title !== lower) searches.push(
            query(collection(firestore, "publicProfiles"), orderBy("fullName"), startAt(title), endAt(title + "\uf8ff"), limit(take))
        );
        const results = await Promise.all(searches.map(item => getDocs(item)));
        const unique = new Map();
        results.forEach(snap => snap.docs.forEach(item => {
            const user = this.mapPublicProfile({ uid: item.id, ...(item.data() || {}) });
            if (user && user.uid) unique.set(user.uid, user);
        }));
        return Array.from(unique.values()).slice(0, take);
    }

    async getUser(uid) {
        this.requireChatUser();
        const id = String(uid || "").trim();
        if (!id) return null;
        const snap = await getDoc(doc(firestore, "publicProfiles", id));
        return snap.exists() ? this.mapPublicProfile({ uid: snap.id, ...(snap.data() || {}) }) : null;
    }

    async getUserByUsername(username) {
        this.requireChatUser();
        const handle = String(username || "").trim().replace(/^@/, "").toLowerCase();
        if (!handle) return null;
        const index = await getDoc(doc(firestore, "userIndex", "username_" + handle));
        if (index.exists()) {
            const uid = String(index.data().uid || "");
            if (uid) return this.getUser(uid);
        }
        const matches = await getDocs(query(collection(firestore, "publicProfiles"), where("username", "==", handle), limit(1)));
        if (matches.empty) return null;
        const item = matches.docs[0];
        return this.mapPublicProfile({ uid: item.id, ...(item.data() || {}) });
    }

    async startDirectChat(peer) {
        const user = this.requireChatUser();
        const peerId = String(peer && (peer.uid || peer.id) || "");
        if (!peerId || peerId === user.uid) return { ok: false, error: "Choose another HSHS account." };
        const memberIds = [user.uid, peerId].sort();
        const chatId = memberIds.join("__");
        const chatRef = doc(firestore, "chats", chatId);
        try {
            const existing = await getDoc(chatRef);
            if (existing.exists()) {
                const current = existing.data() || {};
                const members = Array.isArray(current.memberIds) ? current.memberIds : (Array.isArray(current.members) ? current.members : []);
                if (!members.includes(user.uid) || !members.includes(peerId)) {
                    return { ok: false, error: "This conversation is not available." };
                }
                if (!Array.isArray(current.memberIds)) {
                    await updateDoc(chatRef, { memberIds: members });
                }
                return { ok: true, chatId };
            }
        } catch (readError) {
            // A missing Firestore document may be unreadable under member-only rules.
            // The create below remains protected by the Firestore create policy.
        }
        const memberNames = {};
        const memberUsernames = {};
        const memberAvatars = {};
        const profile = typeof window !== "undefined" ? (window.hshsProfile || {}) : {};
        memberNames[user.uid] = profile.fullName || user.displayName || "HSHS Student";
        memberNames[peerId] = peer.name || peer.fullName || "HSHS Student";
        memberUsernames[user.uid] = profile.username || "";
        memberUsernames[peerId] = peer.username || "";
        memberAvatars[user.uid] = profile.photoURL || user.photoURL || "";
        memberAvatars[peerId] = peer.photoURL || peer.avatar || "";
        try {
            await setDoc(chatRef, {
                memberIds,
                members: memberIds,
                memberNames,
                memberUsernames,
                memberAvatars,
                group: false,
                name: peer.name || peer.fullName || "HSHS Student",
                updatedAt: serverTimestamp(),
                lastMessage: ""
            });
            return { ok: true, chatId };
        } catch (error) {
            return { ok: false, error: error && error.message || "Could not start this conversation." };
        }
    }

    async joinCampusGroup(room) {
        const user = this.requireChatUser();
        const allowed = ["campus_sports", "campus_choir", "campus_s4", "campus_prefects", "campus_announce"];
        const roomId = String(room && room.id || "");
        if (!allowed.includes(roomId)) return { ok: false, error: "That campus room is not available." };
        const ref = doc(firestore, "chats", roomId);
        try {
            let snapshot;
            try { snapshot = await getDoc(ref); } catch (e) { snapshot = null; }
            if (!snapshot || !snapshot.exists()) {
                await setDoc(ref, {
                    name: String(room.name || "Campus room").slice(0, 80),
                    group: true,
                    campus: true,
                    campusKey: roomId,
                    memberIds: [user.uid],
                    members: [user.uid],
                    memberNames: { [user.uid]: user.displayName || "HSHS Student" },
                    updatedAt: serverTimestamp(),
                    lastMessage: ""
                });
                return { ok: true, chatId: roomId };
            }
            const data = snapshot.data() || {};
            if (data.campus !== true || data.campusKey !== roomId) return { ok: false, error: "That campus room is not available." };
            const members = Array.isArray(data.memberIds) ? data.memberIds : (Array.isArray(data.members) ? data.members : []);
            if (!members.includes(user.uid)) {
                await updateDoc(ref, { memberIds: [...members, user.uid], updatedAt: serverTimestamp() });
            } else if (!Array.isArray(data.memberIds)) {
                await updateDoc(ref, { memberIds: members });
            }
            return { ok: true, chatId: roomId };
        } catch (error) {
            return { ok: false, error: error && error.message || "Could not join this campus room." };
        }
    }

    watchChats(uid, callback) {
        const user = this.requireChatUser();
        if (String(uid) !== user.uid) throw new Error("Chat account mismatch.");
        const primary = new Map();
        const legacy = new Map();
        let failed = false;
        const publish = () => {
            const merged = new Map([...legacy, ...primary]);
            const rows = Array.from(merged.values()).map(entry => {
                const row = entry.data;
                const memberIds = Array.isArray(row.memberIds) ? row.memberIds : (Array.isArray(row.members) ? row.members : []);
                const peerId = memberIds.find(id => id && id !== user.uid) || "";
                const names = row.memberNames || {};
                return {
                    ...row,
                    id: entry.id,
                    memberIds,
                    peerId,
                    name: row.group ? (row.name || "Campus group") : (names[peerId] || row.name || row.peerName || "HSHS Student"),
                    user: (row.memberUsernames && row.memberUsernames[peerId]) || row.user || row.peerUsername || "student",
                    avatar: (row.memberAvatars && row.memberAvatars[peerId]) || row.avatar || "",
                    preview: row.preview || row.lastMessage || "",
                    updatedAt: row.updatedAt || null
                };
            }).sort((a, b) => {
                const at = a.updatedAt && typeof a.updatedAt.toMillis === "function" ? a.updatedAt.toMillis() : 0;
                const bt = b.updatedAt && typeof b.updatedAt.toMillis === "function" ? b.updatedAt.toMillis() : 0;
                return bt - at;
            });
            callback(rows);
        };
        const onError = error => {
            if (failed) return;
            failed = true;
            callback([], error);
        };
        const stopPrimary = onSnapshot(
            query(collection(firestore, "chats"), where("memberIds", "array-contains", user.uid), orderBy("updatedAt", "desc"), limit(100)),
            snap => { primary.clear(); snap.docs.forEach(item => primary.set(item.id, { id: item.id, data: item.data() || {} })); publish(); },
            onError
        );
        const stopLegacy = onSnapshot(
            query(collection(firestore, "chats"), where("members", "array-contains", user.uid), orderBy("updatedAt", "desc"), limit(100)),
            snap => { legacy.clear(); snap.docs.forEach(item => legacy.set(item.id, { id: item.id, data: item.data() || {} })); publish(); },
            onError
        );
        return () => { stopPrimary(); stopLegacy(); };
    }

    watchMessages(chatId, callback) {
        const user = this.requireChatUser();
        const id = String(chatId || "");
        if (!id) throw new Error("Choose a conversation first.");
        return onSnapshot(
            query(collection(firestore, "chats", id, "messages"), orderBy("createdAt", "desc"), limit(150)),
            snap => callback(snap.docs.slice().reverse().map(item => ({ id: item.id, ...(item.data() || {}) }))),
            error => callback([], error)
        );
    }

    async sendMessage(chatId, payload) {
        const user = this.requireChatUser();
        const id = String(chatId || "");
        const text = String(payload && payload.text || "").trim().slice(0, 2000);
        if (!id || !text) throw new Error("Write a message before sending.");
        const chatRef = doc(firestore, "chats", id);
        const snapshot = await getDoc(chatRef);
        if (!snapshot.exists()) throw new Error("This conversation no longer exists.");
        const chat = snapshot.data() || {};
        const members = Array.isArray(chat.memberIds) ? chat.memberIds : (Array.isArray(chat.members) ? chat.members : []);
        if (!members.includes(user.uid)) throw new Error("You are not a member of this conversation.");
        const clientId = String(payload && payload.clientId || ("c" + Date.now())).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100);
        if (!clientId) throw new Error("Message ID is invalid.");
        const messageRef = doc(firestore, "chats", id, "messages", clientId);
        const existingMessage = await getDoc(messageRef);
        if (!existingMessage.exists()) {
            await setDoc(messageRef, {
                text,
                senderId: user.uid,
                senderName: String(payload.senderName || user.displayName || "HSHS Student").slice(0, 80),
                status: "sent",
                kind: "text",
                clientId,
                createdAt: serverTimestamp()
            });
        }
        const update = {
            lastMessage: text.slice(0, 120),
            lastSenderId: user.uid,
            updatedAt: serverTimestamp()
        };
        if (!existingMessage.exists()) {
            members.filter(member => member && member !== user.uid).forEach(member => {
                update["unread." + member] = increment(1);
            });
        }
        await updateDoc(chatRef, update);
        return true;
    }

    async updateMessage(chatId, messageId, patch) {
        const user = this.requireChatUser();
        const id = String(chatId || "");
        const mid = String(messageId || "");
        if (!id || !mid || !patch || typeof patch !== "object") return false;
        const safe = {};
        Object.entries(patch).forEach(([key, value]) => {
            if (key === "reacts." + user.uid && typeof value === "string" && value.length <= 12) safe[key] = value;
        });
        if (!Object.keys(safe).length) return false;
        await updateDoc(doc(firestore, "chats", id, "messages", mid), safe);
        return true;
    }

    async upsertChat(chatId, patch) {
        const user = this.requireChatUser();
        const id = String(chatId || "");
        if (!id || !patch || typeof patch !== "object") return false;
        const safe = {};
        Object.entries(patch).forEach(([key, value]) => {
            if (key === "unread." + user.uid && Number(value) === 0) safe[key] = 0;
        });
        if (!Object.keys(safe).length) return false;
        await updateDoc(doc(firestore, "chats", id), safe);
        return true;
    }

    async setPresence(uid, presence) {
        const user = this.requireChatUser();
        if (String(uid) !== user.uid) throw new Error("Presence account mismatch.");
        await setDoc(doc(firestore, "presence", user.uid), {
            name: String(presence && presence.name || user.displayName || "HSHS Student").slice(0, 80),
            page: String(presence && presence.page || "chat").slice(0, 24),
            online: presence && presence.online !== false,
            lastSeen: serverTimestamp()
        }, { merge: true });
        return true;
    }

    watchPresence(callback) {
        this.requireChatUser();
        return onSnapshot(
            query(collection(firestore, "presence"), where("online", "==", true), limit(200)),
            snap => {
                const map = {};
                snap.docs.forEach(item => { map[item.id] = item.data() || {}; });
                callback(map);
            },
            error => callback({}, error)
        );
    }

    socialItemType(value) {
        const type = String(value || "post").toLowerCase();
        if (type === "posts") return "post";
        if (type === "photos") return "photo";
        if (type === "videos") return "video";
        if (!["post", "photo", "video"].includes(type)) throw new Error("Invalid content type.");
        return type;
    }

    socialDocId(uid, type, itemId) {
        return String(uid) + "__" + String(type) + "__" + encodeURIComponent(String(itemId));
    }

    async hasLiked(itemId, itemType = "post") {
        const user = this.requireSignedInUser();
        const id = String(itemId || "").trim();
        if (!id) return false;
        const type = this.socialItemType(itemType);
        const snap = await getDoc(doc(firestore, "likes", this.socialDocId(user.uid, type, id)));
        return snap.exists() && snap.data().userId === user.uid;
    }

    async isLiked(itemId, itemType = "post") {
        return this.hasLiked(itemId, itemType);
    }

    async addLike(itemId, itemType = "post") {
        const user = this.requireSignedInUser();
        const id = String(itemId || "").trim();
        if (!id || id.length > 180) throw new Error("Invalid content item.");
        const type = this.socialItemType(itemType);
        await setDoc(doc(firestore, "likes", this.socialDocId(user.uid, type, id)), {
            userId: user.uid,
            itemId: id,
            type,
            createdAt: serverTimestamp()
        });
        return true;
    }

    async removeLike(itemId, itemType = "post") {
        const user = this.requireSignedInUser();
        const id = String(itemId || "").trim();
        if (!id) return false;
        const type = this.socialItemType(itemType);
        const ref = doc(firestore, "likes", this.socialDocId(user.uid, type, id));
        const snap = await getDoc(ref);
        if (!snap.exists() || snap.data().userId !== user.uid) return false;
        await deleteDoc(ref);
        return true;
    }

    async toggleLike(itemId, itemType = "post") {
        const liked = await this.hasLiked(itemId, itemType);
        if (liked) await this.removeLike(itemId, itemType);
        else await this.addLike(itemId, itemType);
        const id = String(itemId || "").trim();
        const type = this.socialItemType(itemType);
        const snap = await getDocs(query(collection(firestore, "likes"), where("itemId", "==", id)));
        const likes = snap.docs.filter(item => (item.data() || {}).type === type).length;
        return { ok: true, liked: !liked, likes };
    }

    async isSaved(itemId) {
        const user = this.requireSignedInUser();
        const id = String(itemId || "").trim();
        if (!id) return false;
        const ref = doc(firestore, "saves", this.socialDocId(user.uid, "item", id));
        const snap = await getDoc(ref);
        return snap.exists() && snap.data().userId === user.uid;
    }

    async toggleSave(itemId) {
        const user = this.requireSignedInUser();
        const id = String(itemId || "").trim();
        if (!id || id.length > 180) throw new Error("Invalid content item.");
        const ref = doc(firestore, "saves", this.socialDocId(user.uid, "item", id));
        const snap = await getDoc(ref);
        if (snap.exists() && snap.data().userId === user.uid) {
            await deleteDoc(ref);
            return { ok: true, saved: false };
        }
        await setDoc(ref, { userId: user.uid, itemId: id, createdAt: serverTimestamp() });
        return { ok: true, saved: true };
    }

    async listSaved() {
        const user = this.requireSignedInUser();
        const snap = await getDocs(query(collection(firestore, "saves"), where("userId", "==", user.uid)));
        return snap.docs.map(item => item.data().itemId).filter(Boolean);
    }

    async listLikes() {
        const user = this.requireSignedInUser();
        const snap = await getDocs(query(collection(firestore, "likes"), where("userId", "==", user.uid)));
        return snap.docs.map(item => item.data().itemId).filter(Boolean);
    }

    async isFollowing(targetId) {
        const user = this.requireSignedInUser();
        const target = String(targetId || "").trim();
        if (!target || target === user.uid) return false;
        const ref = doc(firestore, "follows", user.uid + "_" + target);
        const snap = await getDoc(ref);
        return snap.exists() && snap.data().followerId === user.uid;
    }

    async toggleFollow(targetId) {
        const user = this.requireSignedInUser();
        const target = String(targetId || "").trim();
        if (!target || target === user.uid) return { ok: false, error: "Choose another HSHS account.", following: false };
        const ref = doc(firestore, "follows", user.uid + "_" + target);
        const snap = await getDoc(ref);
        if (snap.exists() && snap.data().followerId === user.uid) {
            await deleteDoc(ref);
            return { ok: true, following: false };
        }
        await setDoc(ref, { followerId: user.uid, followingId: target, createdAt: serverTimestamp() });
        return { ok: true, following: true };
    }

    async followCounts(uid) {
        const target = String(uid || "").trim();
        if (!target) return { followers: 0, following: 0 };
        this.requireSignedInUser();
        const [followers, following] = await Promise.all([
            getDocs(query(collection(firestore, "follows"), where("followingId", "==", target))),
            getDocs(query(collection(firestore, "follows"), where("followerId", "==", target)))
        ]);
        return { followers: followers.size, following: following.size };
    }

    async listFollowers(uid) {
        const target = String(uid || "").trim();
        if (!target) return [];
        this.requireSignedInUser();
        const snap = await getDocs(query(collection(firestore, "follows"), where("followingId", "==", target)));
        const ids = snap.docs.map(item => item.data().followerId).filter(Boolean);
        return (await Promise.all(ids.map(id => this.getUser(id)))).filter(Boolean);
    }

    async listFollowing(uid) {
        const target = String(uid || "").trim();
        if (!target) return [];
        this.requireSignedInUser();
        const snap = await getDocs(query(collection(firestore, "follows"), where("followerId", "==", target)));
        const ids = snap.docs.map(item => item.data().followingId).filter(Boolean);
        return (await Promise.all(ids.map(id => this.getUser(id)))).filter(Boolean);
    }

    async getAuthenticatedUid() {
        const user = auth?.currentUser;
        return user && !user.isAnonymous ? user.uid : null;
    }
}

export const db = new Database();
if (typeof window !== "undefined") {
    window.db = db;
}
export default db;
