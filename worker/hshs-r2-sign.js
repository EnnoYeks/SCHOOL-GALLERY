/**
 * HSHS World — R2 + Admin Worker
 * Binding: MEDIA_BUCKET (hshs-world-media)
 * Vars: ADMIN_EMAILS (comma list), SUPABASE_URL, ALLOWED_ORIGINS (optional comma list)
 * Secret: SUPABASE_SERVICE_ROLE_KEY
 *
 * Existing routes kept working:
 *   POST /sign (Firebase auth), PUT /put (Firebase auth + object ownership), GET /list (admin only), GET /
 *
 * New admin routes (require verified Firebase ID token + verified email in ADMIN_EMAILS):
 *   GET    /admin/me
 *   GET    /admin/posts
 *   POST   /admin/posts
 *   PATCH  /admin/posts/:id
 *   DELETE /admin/posts/:id
 *   POST   /admin/content          (unified posts|photos|videos)
 *   PATCH  /admin/content/:target/:id
 *   DELETE /admin/content/:target/:id
 *   PUT    /admin/upload
 *   POST   /admin/feature
 *   POST   /admin/events
 *   DELETE /admin/events/:id
 */

const PROJECT_ID = "school-gallery-62032";
const ISSUER = "https://securetoken.google.com/" + PROJECT_ID;
const ALLOWED_ORIGIN = "https://hshsgallery.vercel.app";

let certsCache = { keys: null, expires: 0 };

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runScheduledIntelligence(env, controller.scheduledTime));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const bucket = env.MEDIA_BUCKET || env.MEDIA || env.BUCKET || env.hshs_world_media;
    const isAdminRoute = url.pathname.startsWith("/admin/");
    const origin = request.headers.get("Origin") || "";
    const reply = (data, status = 200, admin = isAdminRoute) => json(data, status, admin, origin, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors(isAdminRoute, origin, env) });
    }

    if (url.pathname === "/" || url.pathname === "") {
      return reply({ ok: true, service: "hshs-r2-sign" }, 200, isAdminRoute);
    }

    if (url.pathname === "/media" && request.method === "GET") {
      if (!bucket) return reply({ error: "No R2 binding" }, 500, false);
      const key = String(url.searchParams.get("key") || "");
      if (!key || key.startsWith("/") || key.includes("..") || !isUserMediaKey(key)) {
        return reply({ error: "Invalid media key" }, 400, false);
      }
      let head;
      try { head = await bucket.head(key); } catch (e) { return reply({ error: "Media lookup unavailable" }, 503, false); }
      if (!head) return reply({ error: "Media not found" }, 404, false);

      let published = false;
      try {
        const lookupFields = { posts: ["media_key", "processed_key"], photos: ["media_key", "processed_key"], videos: ["media_key", "poster_key", "preview_key", "processed_key"] };
        for (const table of Object.keys(lookupFields)) {
          for (const field of lookupFields[table]) {
            const lookupValue = field === "processed_key" ? key.replace(/\/(?:thumb|medium|large)\.webp$/i, "") : key;
            const params = { select: "id", [field]: "eq." + lookupValue, limit: "1" };
            if (table === "posts") params.or = "(status.eq.published,and(is_official.eq.true,status.is.null))";
            else params.or = "(status.is.null,status.eq.published)";
            const rows = await intelligenceRequest(env, table, params);
            if (Array.isArray(rows) && rows.length) { published = true; break; }
          }
          if (published) break;
        }
      } catch (e) {
        return reply({ error: "Media publication status could not be verified" }, 503, false);
      }

      let owner = false;
      const verified = await verifyFirebaseToken(request);
      if (verified.ok && head.customMetadata && head.customMetadata.uid === verified.uid) owner = true;
      if (!published && !owner) return reply({ error: "Media is not publicly available" }, verified.ok ? 403 : 401, false);

      const rangeHeader = request.headers.get("Range") || "";
      let range = null;
      if (rangeHeader) {
        const match = rangeHeader.match(/^bytes=(\d+)-(\d*)$/);
        if (!match) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + head.size } });
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), head.size - 1) : head.size - 1;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= head.size) {
          return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + head.size } });
        }
        range = { offset: start, length: end - start + 1 };
      }
      let object;
      try { object = await bucket.get(key, range ? { range } : undefined); } catch (e) { return reply({ error: "Media read failed" }, 502, false); }
      if (!object) return reply({ error: "Media not found" }, 404, false);
      const headers = new Headers();
      headers.set("Content-Type", object.httpMetadata && object.httpMetadata.contentType || head.httpMetadata && head.httpMetadata.contentType || "application/octet-stream");
      headers.set("Accept-Ranges", "bytes");
      headers.set("Cache-Control", published ? "public, max-age=60" : "private, no-store");
      if (object.httpEtag || head.httpEtag) headers.set("ETag", object.httpEtag || head.httpEtag);
      if (range) {
        headers.set("Content-Range", "bytes " + range.offset + "-" + (range.offset + range.length - 1) + "/" + head.size);
        headers.set("Content-Length", String(range.length));
      } else if (Number.isFinite(head.size)) {
        headers.set("Content-Length", String(head.size));
      }
      return new Response(object.body, { status: range ? 206 : 200, headers });
    }

    // Existing public routes
    if (url.pathname === "/list" && request.method === "GET") {
      const verified = await verifyFirebaseToken(request);
      if (!verified.ok) return reply({ error: verified.error }, verified.status);
      if (!isAdmin(verified, env)) return reply({ error: "Forbidden" }, 403);
      if (!bucket) return reply({ error: "No R2 binding" }, 500);
      const requestedLimit = Number(url.searchParams.get("limit") || 100);
      const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(100, Math.floor(requestedLimit))) : 100;
      const prefix = url.searchParams.get("prefix") || undefined;
      const cursor = url.searchParams.get("cursor") || undefined;
      const listed = await bucket.list({ limit, prefix, cursor });
      const objects = (listed.objects || []).map(o => ({ key: o.key, size: o.size, uploaded: o.uploaded }));
      return reply({ objects, truncated: !!listed.truncated, cursor: listed.truncated ? (listed.cursor || null) : null });
    }

    if ((url.pathname === "/sign" || url.pathname === "/sign/") && request.method === "POST") {
      if (!bucket) return reply({ error: "No R2 binding" }, 500);
      const verified = await verifyFirebaseToken(request);
      if (!verified.ok) return reply({ error: verified.error }, verified.status);
      let body = {};
      try { body = await request.json(); } catch (e) { return reply({ error: "Invalid JSON" }, 400); }
      const key = String(body.key || "").replace(/^\/+/, "");
      const contentType = normalizeType(body.contentType);
      const size = Number(body.size);
      if (!key || key.includes("..") || key.startsWith("admin/") || !isUserMediaKey(key)) return reply({ error: "Invalid key" }, 400);
      const isVideo = contentType === "video/mp4" || contentType === "video/webm";
      const isPhoto = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(contentType);
      if (!isVideo && !isPhoto) return reply({ error: "Unsupported media type: " + String(body.contentType || "") }, 415);
      const max = isVideo ? 104857600 : 52428800;
      if (!Number.isSafeInteger(size) || size <= 0 || size > max) return reply({ error: "Invalid or oversized upload" }, 413);
      const canWrite = await assertCanWrite(bucket, verified.uid, key);
      if (!canWrite.ok) return reply({ error: canWrite.error }, canWrite.status);
      const putUrl = url.origin + "/put?key=" + encodeURIComponent(key) + "&size=" + encodeURIComponent(size) + "&contentType=" + encodeURIComponent(contentType);
      return reply({ url: putUrl, putUrl, key });
    }

    if (url.pathname === "/put" && request.method === "PUT") {
      if (!bucket) return reply({ error: "No R2 binding" }, 500);
      const verified = await verifyFirebaseToken(request);
      if (!verified.ok) return reply({ error: verified.error }, verified.status);
      const key = url.searchParams.get("key") || "";
      if (!key || key.includes("..") || key.startsWith("admin/") || !isUserMediaKey(key)) return reply({ error: "Invalid key" }, 400);
      const contentType = normalizeType(request.headers.get("content-type") || "application/octet-stream");
      const isVideo = contentType === "video/mp4" || contentType === "video/webm";
      const isPhoto = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(contentType);
      if (!isVideo && !isPhoto) return reply({ error: "Unsupported media type" }, 415);
      const lengthHeader = request.headers.get("content-length");
      const declaredLen = lengthHeader && /^\d+$/.test(lengthHeader) ? Number(lengthHeader) : null;
      const expectedSize = Number(url.searchParams.get("size"));
      const expectedType = normalizeType(url.searchParams.get("contentType"));
      const max = isVideo ? 104857600 : 52428800;
      if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0 || expectedSize > max) return reply({ error: "Invalid signed size" }, 400);
      if (lengthHeader && declaredLen === null) return reply({ error: "Invalid Content-Length" }, 400);
      if (declaredLen !== null && (declaredLen <= 0 || declaredLen > max || declaredLen !== expectedSize)) return reply({ error: "Upload size does not match signed request" }, 413);
      if (contentType !== expectedType) return reply({ error: "Upload type does not match signed request" }, 400);
      if (!request.body) return reply({ error: "Upload body is missing" }, 400);
      const canWrite = await assertCanWrite(bucket, verified.uid, key);
      if (!canWrite.ok) return reply({ error: canWrite.error }, canWrite.status);
      let uploadedBytes = 0;
      const guardedBody = request.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
          uploadedBytes += chunk.byteLength || 0;
          if (uploadedBytes > max || uploadedBytes > expectedSize) throw new Error("Upload exceeded signed size");
          controller.enqueue(chunk);
        },
        flush() {
          if (uploadedBytes !== expectedSize) throw new Error("Upload size did not match signed request");
        }
      }));
      try {
        await bucket.put(key, guardedBody, { httpMetadata: { contentType }, customMetadata: { uid: verified.uid } });
      } catch (e) {
        return reply({ error: "R2 write failed: " + (e && e.message ? e.message : "unknown error") }, 502);
      }
      return new Response(null, { status: 200, headers: cors(false, origin, env) });
    }

    // Public, read-only Home Hero configuration. Only enabled slide metadata is exposed.
    if (url.pathname === "/home/hero" && request.method === "GET") {
      try {
        const rows = await intelligenceRequest(env, "hshs_home_hero_settings", { select: "slides", id: "eq.home", limit: "1" });
        const slides = Array.isArray(rows) && rows[0] && Array.isArray(rows[0].slides) ? rows[0].slides : [];
        return reply({ slides: slides.filter(slide => slide && slide.enabled === true && isAllowedHeroImage(slide.url)).slice(0, 8).map(slide => ({ url: slide.url, alt: String(slide.alt || "").slice(0, 120), order: Number(slide.order) || 0 })) }, 200, false);
      } catch (e) {
        return reply({ slides: [], error: "Hero settings unavailable" }, 503, false);
      }
    }

    // Authenticated student publishing. All writes use the Worker service-role client;
    // author identity and privileged flags are derived here, never from the browser.
    if (url.pathname === "/content" && request.method === "POST") {
      const verified = await verifyFirebaseToken(request);
      if (!verified.ok) return reply({ error: verified.error }, verified.status, false);
      if (verified.emailVerified !== true) return reply({ error: "Verify your email before publishing." }, 403, false);
      let body = {};
      try { body = await request.json(); } catch (e) { return reply({ error: "Invalid JSON" }, 400, false); }
      const target = String(body.target || "posts");
      if (!ALLOWED.has(target)) return reply({ error: "Invalid target" }, 400, false);
      if (!bucket) return reply({ error: "Media storage is unavailable" }, 503, false);
      let displayName = String(verified.name || "");
      try {
        const profiles = await intelligenceRequest(env, "users", {
          select: "full_name", firebase_uid: "eq." + verified.uid, limit: "1"
        });
        if (Array.isArray(profiles) && profiles[0] && profiles[0].full_name) displayName = String(profiles[0].full_name);
      } catch (e) {}
      const validation = studentContentPayload(body, target, verified.uid, displayName);
      if (!validation.ok) return reply({ error: validation.error }, 400, false);

      // Every R2 object referenced by a student submission must belong to that Firebase UID.
      const mediaKeys = [validation.data.media_key, validation.data.poster_key].filter(Boolean);
      for (const key of new Set(mediaKeys)) {
        if (!isUserMediaKey(key)) return reply({ error: "Invalid media object key" }, 400, false);
        let object;
        try { object = await bucket.head(key); } catch (e) { return reply({ error: "Could not verify uploaded media ownership" }, 503, false); }
        if (!object || !object.customMetadata || object.customMetadata.uid !== verified.uid) {
          return reply({ error: "Media is missing or does not belong to this account" }, 403, false);
        }
      }
      // Image variants are stored below the processed_key prefix. Verify every expected object
      // before persisting the prefix because the admin cleanup route later uses it for deletion.
      if (validation.data.processed_key) {
        const prefix = validation.data.processed_key.replace(/\/+$/, "");
        if (!/^media\/[a-zA-Z0-9_-]+$/.test(prefix)) return reply({ error: "Invalid processed media prefix" }, 400, false);
        for (const name of ["thumb", "medium", "large"]) {
          let variant;
          try { variant = await bucket.head(prefix + "/" + name + ".webp"); } catch (e) { return reply({ error: "Could not verify processed media ownership" }, 503, false); }
          if (!variant || !variant.customMetadata || variant.customMetadata.uid !== verified.uid) {
            return reply({ error: "Processed media is missing or does not belong to this account" }, 403, false);
          }
        }
      }
      const sb = supabaseClient(env);
      const { data, error } = await sb.from(target).insert(validation.data).select("*").single();
      if (error) return reply({ error: error.message || "Publishing failed" }, 500, false);
      return reply(data, 201, false);
    }

    // Student content reports are submitted through the Worker so the browser never
    // receives direct write access to the private content_reports table.
    if (url.pathname === "/reports" && request.method === "POST") {
      const verified = await verifyFirebaseToken(request);
      if (!verified.ok) return reply({ error: verified.error }, verified.status, false);
      if (verified.emailVerified !== true) return reply({ error: "Verify your email before reporting content." }, 403, false);
      let rawBody = "";
      try { rawBody = await request.text(); } catch (e) { return reply({ error: "Invalid request body" }, 400, false); }
      if (rawBody.length > 8192) return reply({ error: "Report request is too large." }, 413, false);
      let body = {};
      try { body = JSON.parse(rawBody); } catch (e) { return reply({ error: "Invalid JSON" }, 400, false); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Invalid report request" }, 400, false);
      const table = String(body.table || body.item_table || "");
      const itemId = String(body.id || body.item_id || "").toLowerCase();
      const reason = String(body.reason || "");
      const note = String(body.note || "").trim();
      if (!ALLOWED.has(table)) return reply({ error: "Invalid content type" }, 400, false);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) return reply({ error: "Invalid content ID" }, 400, false);
      if (!["inappropriate", "bullying", "private_info", "spam", "other"].includes(reason)) return reply({ error: "Choose a valid report reason." }, 400, false);
      if (note.length > 300) return reply({ error: "Report notes can be up to 300 characters." }, 400, false);
      try {
        const filters = { select: "id,author_id", id: "eq." + itemId, limit: "1" };
        filters.or = table === "posts" ? "(status.eq.published,and(is_official.eq.true,status.is.null))" : "(status.is.null,status.eq.published)";
        const items = await intelligenceRequest(env, table, filters);
        if (!Array.isArray(items) || !items.length) return reply({ error: "That content is not available to report." }, 404, false);
        if (String(items[0].author_id || "") === verified.uid) return reply({ error: "You cannot report your own content." }, 403, false);
        const response = await fetch(supabaseRestUrl(env, "content_reports", {}), {
          method: "POST",
          headers: {
            apikey: env.SUPABASE_SERVICE_ROLE_KEY,
            Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
            "Content-Type": "application/json",
            Prefer: "return=representation"
          },
          body: JSON.stringify({ item_table: table, item_id: itemId, reporter_id: verified.uid, reason, note: note || null })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (result && result.code === "23505") return reply({ error: "You have already reported this content.", code: "23505" }, 409, false);
          return reply({ error: "Your report could not be saved. Please try again." }, 503, false);
        }
        return reply({ ok: true, report: Array.isArray(result) ? result[0] : result }, 201, false);
      } catch (e) {
        return reply({ error: "Reporting is temporarily unavailable." }, 503, false);
      }
    }

    // Admin routes
    if (isAdminRoute) {
      const verified = await verifyFirebaseToken(request);
      if (!verified.ok) return reply({ error: verified.error }, verified.status, true);
      const uid = verified.uid;
      if (!isAdmin(verified, env)) return reply({ error: "Forbidden" }, 403, true);

      const sb = supabaseClient(env);

      if (url.pathname === "/admin/home-hero" && request.method === "GET") {
        try {
          const rows = await intelligenceRequest(env, "hshs_home_hero_settings", { select: "*", id: "eq.home", limit: "1" });
          return reply({ slides: Array.isArray(rows) && rows[0] && Array.isArray(rows[0].slides) ? rows[0].slides : [] }, 200, true);
        } catch (e) { return reply({ error: "Home Hero settings unavailable: " + safeError(e) }, 503, true); }
      }

      if (url.pathname === "/admin/home-hero" && request.method === "PUT") {
        let body = {};
        try { body = await request.json(); } catch (e) { return reply({ error: "Invalid JSON" }, 400, true); }
        if (!Array.isArray(body.slides) || body.slides.length > 8) return reply({ error: "Provide up to 8 Hero slides." }, 400, true);
        const slides = [];
        for (let i = 0; i < body.slides.length; i++) {
          const item = body.slides[i] || {};
          const key = String(item.key || "").trim();
          const urlValue = String(item.url || "").trim();
          if (!/^admin\/[a-zA-Z0-9_-]+\/[0-9a-f-]{36}\.(?:jpg|jpeg|png|webp)$/i.test(key) || !key.startsWith("admin/" + uid + "/") || !isAllowedHeroImage(urlValue) || urlValue !== PUBLIC_MEDIA_BASE + "/" + key) return reply({ error: "Hero images must be uploaded through the Admin R2 upload flow." }, 400, true);
          slides.push({ key, url: urlValue, alt: String(item.alt || "").trim().slice(0, 120), enabled: item.enabled === true, order: i });
        }
        try {
          const saved = await intelligenceRequest(env, "hshs_home_hero_settings", { on_conflict: "id" }, {
            method: "POST", body: { id: "home", slides, updated_at: new Date().toISOString(), updated_by: uid },
            prefer: "resolution=merge-duplicates,return=representation"
          });
          return reply({ ok: true, slides: Array.isArray(saved) && saved[0] ? saved[0].slides : slides }, 200, true);
        } catch (e) { return reply({ error: "Could not save Home Hero settings: " + safeError(e) }, 503, true); }
      }

      // Intelligence Centre: all endpoints remain behind the existing verified-admin gate.
      if (url.pathname === "/admin/intelligence/overview" && request.method === "GET") {
        try {
          const metrics = await intelligenceMetrics(env, bucket);
          const [reports, runs] = await Promise.all([
            intelligenceSelect(env, "hshs_admin_reports", "id,report_type,period_start,period_end,status,summary,created_at", "created_at.desc", 8),
            intelligenceSelect(env, "hshs_automation_runs", "id,job_name,trigger_type,status,started_at,finished_at,details", "started_at.desc", 8)
          ]);
          return reply({ status: metrics.warnings.length ? "partial" : "live", metrics, reports, runs, generated_at: new Date().toISOString() }, 200, true);
        } catch (e) {
          return reply({ error: "Intelligence overview unavailable: " + safeError(e) }, 503, true);
        }
      }

      if (url.pathname === "/admin/intelligence/reports" && request.method === "GET") {
        try {
          const reports = await intelligenceSelect(env, "hshs_admin_reports", "*", "created_at.desc", 50);
          return reply({ reports }, 200, true);
        } catch (e) { return reply({ error: "Reports unavailable: " + safeError(e) }, 503, true); }
      }

      if (url.pathname === "/admin/intelligence/run" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) { return reply({ error: "Invalid JSON" }, 400, true); }
        const type = String(body.type || "");
        if (!["daily", "weekly", "monthly"].includes(type)) return reply({ error: "Invalid report type" }, 400, true);
        try {
          const result = await runIntelligenceReport(env, type, new Date(), "manual", uid, bucket);
          return reply({ ok: true, report: result.report, message: result.message }, 200, true);
        } catch (e) { return reply({ error: "Report generation failed: " + safeError(e) }, 503, true); }
      }

      if (url.pathname === "/admin/intelligence/ask" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) { return reply({ error: "Invalid JSON" }, 400, true); }
        const question = String(body.question || "").trim().slice(0, 500);
        if (!question) return reply({ error: "Enter a question" }, 400, true);
        if (looksLikePersonalData(question)) return reply({ error: "Remove names, contact details, student IDs and private report information before asking." }, 400, true);
        if (/@|\b(?:\+?\d[\d\s().-]{7,}\d)\b/i.test(question) || /student name|private message|student record|reporter identity|phone number|email address/i.test(question)) return reply({ error: "Ask about aggregate platform operations only. Do not include student or personal information." }, 400, true);
        if (!env.AI || typeof env.AI.run !== "function") return reply({ error: "Workers AI is not configured. Reports remain available without AI." }, 503, true);
        try {
          const metrics = await intelligenceMetrics(env, bucket);
          const safeContext = { metrics, recentReportTypes: (await intelligenceSelect(env, "hshs_admin_reports", "report_type,period_start,period_end,status,summary", "created_at.desc", 5)).map(r => ({ report_type:r.report_type, period_start:r.period_start, period_end:r.period_end, status:r.status, summary:r.summary })) };
          const output = await env.AI.run(env.AI_MODEL || "@cf/meta/llama-3.1-8b-instruct", {
            messages: [
              { role: "system", content: "You are the HSHS World admin operations assistant. Answer only from the aggregate operational context supplied. Never infer missing numbers, identify students, request personal data, or make disciplinary decisions. If data is unavailable, say so. Keep answers concise and practical." },
              { role: "user", content: "Operational context (aggregated only): " + JSON.stringify(safeContext) + "\nAdministrator question: " + question }
            ]
          });
          return reply({ answer: String(output && (output.response || output.result || "") || "No answer returned.") }, 200, true);
        } catch (e) { return reply({ error: "AI assistant failed: " + safeError(e) }, 503, true); }
      }

      if (url.pathname === "/admin/intelligence/draft" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) { return reply({ error: "Invalid JSON" }, 400, true); }
        const brief = String(body.brief || "").trim().slice(0, 1000);
        if (!brief) return reply({ error: "Enter an announcement brief" }, 400, true);
        if (looksLikePersonalData(brief)) return reply({ error: "Remove names, contact details, student IDs and private student information from the brief." }, 400, true);
        if (/@|\b(?:\+?\d[\d\s().-]{7,}\d)\b/i.test(brief) || /student name|private message|student record|phone number|email address/i.test(brief)) return reply({ error: "Remove student and personal information before requesting a draft." }, 400, true);
        if (!env.AI || typeof env.AI.run !== "function") return reply({ error: "Workers AI is not configured." }, 503, true);
        try {
          const output = await env.AI.run(env.AI_MODEL || "@cf/meta/llama-3.1-8b-instruct", {
            messages: [
              { role: "system", content: "Draft a clear, age-appropriate school announcement using only facts supplied in the brief. Do not invent dates, names, locations or claims. Do not include personal student data. Return draft text only. This is not published automatically." },
              { role: "user", content: brief }
            ]
          });
          return reply({ draft: String(output && (output.response || output.result || "") || "") }, 200, true);
        } catch (e) { return reply({ error: "Draft generation failed: " + safeError(e) }, 503, true); }
      }

      if (url.pathname === "/admin/me" && request.method === "GET") {
        return reply({ uid, email: verified.email, admin: true }, 200, true);
      }

      if (url.pathname === "/admin/reports" && request.method === "GET") {
        const { data: reports, error } = await sb.from("content_reports")
          .select("*").eq("status", "open").order("created_at", { ascending: false }).limit(100);
        if (error) return reply({ error: error.message }, 500, true);
        const joined = await Promise.all((reports || []).map(async report => {
          const target = ALLOWED.has(report.item_table) ? report.item_table : null;
          if (!target) return { ...report, item: null, title: "Unknown content", thumbnail: "" };
          const { data: item, error: itemError } = await sb.from(target)
            .select("id,title,description,image,image_url,thumbnail_url,media_key,poster_key")
            .eq("id", report.item_id).maybeSingle();
          if (itemError) console.warn("Report item lookup failed", itemError.message);
          const key = item && (item.poster_key || "");
          const thumbnail = key ? PUBLIC_MEDIA_BASE + "/" + String(key).replace(/^\/+/, "") :
            (item && (item.thumbnail_url || item.image_url || item.image) || "");
          return { ...report, item: item || null, title: item && (item.title || item.description) || "Content unavailable", thumbnail };
        }));
        return reply({ reports: joined }, 200, true);
      }

      const reportMatch = url.pathname.match(/^\/admin\/reports\/([^/]+)$/);
      if (reportMatch && request.method === "PATCH") {
        let body = {};
        try { body = await request.json(); } catch (e) {}
        if (!["actioned", "dismissed"].includes(body.status)) return reply({ error: "Invalid report status" }, 400, true);
        const { data, error } = await sb.from("content_reports").update({ status: body.status })
          .eq("id", reportMatch[1]).eq("status", "open").select("*").maybeSingle();
        if (error) return reply({ error: error.message }, 500, true);
        if (!data) return reply({ error: "Open report not found" }, 404, true);
        return reply(data, 200, true);
      }

      if (url.pathname === "/admin/posts" && request.method === "GET") {
        const { data, error } = await sb.from("posts").select("*").eq("is_official", true).order("created_at", { ascending: false });
        if (error) return reply({ error: error.message }, 500, true);
        return reply({ posts: data || [] }, 200, true);
      }

      if (url.pathname === "/admin/posts" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const validation = validatePost(body);
        if (!validation.ok) return reply({ error: validation.error }, 400, true);
        const payload = {
          ...validation.data,
          author_id: uid,
          author_role: "admin",
          is_official: true,
          updated_at: new Date().toISOString()
        };
        const { data, error } = await sb.from("posts").insert(payload).select().single();
        if (error) return reply({ error: error.message }, 500, true);
        return reply(data, 201, true);
      }

      const postIdMatch = url.pathname.match(/^\/admin\/posts\/([^/]+)$/);
      if (postIdMatch && request.method === "PATCH") {
        const id = postIdMatch[1];
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const validation = validatePost(body, true);
        if (!validation.ok) return reply({ error: validation.error }, 400, true);
        const patch = { ...validation.data, updated_at: new Date().toISOString() };
        delete patch.author_id; delete patch.author_role; delete patch.is_official;
        const { data, error } = await sb.from("posts").update(patch).eq("id", id).eq("is_official", true).select().single();
        if (error) return reply({ error: error.message }, error.code === "PGRST116" ? 404 : 500, true);
        if (!data) return reply({ error: "Post not found" }, 404, true);
        return reply(data, 200, true);
      }

      if (postIdMatch && request.method === "DELETE") {
        const id = postIdMatch[1];
        const { data: row } = await sb.from("posts").select("media_key").eq("id", id).eq("is_official", true).single();
        if (row && row.media_key && bucket) {
          try { await bucket.delete(row.media_key); } catch (e) {}
        }
        const { error } = await sb.from("posts").delete().eq("id", id).eq("is_official", true);
        if (error) return reply({ error: error.message }, 500, true);
        return new Response(null, { status: 204, headers: cors(true, origin, env) });
      }

      if (url.pathname === "/admin/upload" && request.method === "PUT") {
        if (!bucket) return reply({ error: "No R2 binding" }, 500, true);
        const contentType = normalizeType(request.headers.get("content-type") || "");
        const lengthHeader = request.headers.get("content-length");
        const contentLength = lengthHeader && /^\d+$/.test(lengthHeader) ? Number(lengthHeader) : null;
        const kind = contentType.startsWith("video/") ? "video" : "photo";
        const max = kind === "video" ? 104857600 : 52428800;
        if (lengthHeader && contentLength === null) return reply({ error: "Invalid Content-Length" }, 400, true);
        if (contentLength !== null && (!Number.isSafeInteger(contentLength) || contentLength <= 0 || contentLength > max)) return reply({ error: "File too large or invalid size" }, 413, true);
        if (!request.body) return reply({ error: "Upload body is missing" }, 400, true);
        const allowed = kind === "video" ? ["video/mp4", "video/webm"] : ["image/jpeg", "image/png", "image/webp"];
        if (!allowed.includes(contentType)) return reply({ error: "Unsupported type: " + String(request.headers.get("content-type") || "") }, 415, true);
        const ext = contentType.split("/")[1] || "bin";
        const key = "admin/" + uid + "/" + crypto.randomUUID() + "." + ext;
        let uploadedBytes = 0;
        const guardedBody = request.body.pipeThrough(new TransformStream({
          transform(chunk, controller) {
            uploadedBytes += chunk.byteLength || 0;
            if (uploadedBytes > max) throw new Error("Upload exceeded maximum size");
            controller.enqueue(chunk);
          },
          flush() {
            if (contentLength !== null && uploadedBytes !== contentLength) throw new Error("Upload length mismatch");
          }
        }));
        try {
          await bucket.put(key, guardedBody, { httpMetadata: { contentType }, customMetadata: { uid } });
        } catch (e) {
          return reply({ error: "R2 admin upload failed: " + (e && e.message ? e.message : "unknown error") }, 502, true);
        }
        return reply({ key }, 200, true);
      }

      if (url.pathname === "/admin/feature" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const { id, featured, col } = body;
        if (!id || !ALLOWED.has(col)) return reply({ error: "Invalid feature request" }, 400, true);
        const patch = featured ? { featured: true, featured_at: new Date().toISOString() } : { featured: false, featured_at: null };
        const { error } = await sb.from(col).update(patch).eq("id", id);
        if (error) return reply({ error: error.message }, 500, true);
        return reply({ ok: true }, 200, true);
      }

      if (url.pathname === "/admin/events" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) {}
        if (!body.title || !body.date) return reply({ error: "Title and date required" }, 400, true);
        const title = String(body.title || "").trim().slice(0, 160);
        const description = String(body.description || "").trim().slice(0, 2000);
        const cover_url = String(body.cover_url || "").trim().slice(0, 600);
        if (!title) return reply({ error: "Title required" }, 400, true);
        const { data, error } = await sb.from("events").insert({ title, date: body.date, location: String(body.location || "").trim().slice(0, 160), description, cover_url }).select().single();
        if (error) return reply({ error: error.message }, 500, true);
        return reply(data, 201, true);
      }

      const eventIdMatch = url.pathname.match(/^\/admin\/events\/([^/]+)$/);
      if (eventIdMatch && request.method === "PATCH") {
        const id = eventIdMatch[1];
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const patch = {};
        if (typeof body.title === "string") patch.title = body.title.trim().slice(0, 160);
        if (typeof body.date === "string") patch.date = body.date;
        if (typeof body.location === "string") patch.location = body.location.trim().slice(0, 160);
        if (typeof body.description === "string") patch.description = body.description.trim().slice(0, 2000);
        if (typeof body.cover_url === "string") patch.cover_url = body.cover_url.trim().slice(0, 600);
        if (!Object.keys(patch).length) return reply({ error: "No event fields provided" }, 400, true);
        if (patch.title !== undefined && !patch.title) return reply({ error: "Title required" }, 400, true);
        const { data, error } = await sb.from("events").update(patch).eq("id", id).select().single();
        if (error) return reply({ error: error.message }, 500, true);
        return reply(data, 200, true);
      }
      if (eventIdMatch && request.method === "DELETE") {
        const id = eventIdMatch[1];
        const { error } = await sb.from("events").delete().eq("id", id);
        if (error) return reply({ error: error.message }, 500, true);
        return new Response(null, { status: 204, headers: cors(true, origin, env) });
      }

      // Unified content routes used by admin-api.js (posts | photos | videos)
      if (url.pathname === "/admin/content" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const target = String(body.target || "posts");
        if (!ALLOWED.has(target)) return reply({ error: "Invalid target" }, 400, true);
        const row = contentPayload(body, target, uid);
        if (!row.ok) return reply({ error: row.error }, 400, true);
        const { data, error } = await sb.from(target).insert(row.data).select().single();
        if (error) return reply({ error: error.message || "Insert failed" }, 500, true);
        return reply(data, 201, true);
      }

      const contentMatch = url.pathname.match(/^\/admin\/content\/([^/]+)\/([^/]+)$/);
      if (contentMatch && request.method === "PATCH") {
        const target = contentMatch[1];
        const id = contentMatch[2];
        if (!ALLOWED.has(target)) return reply({ error: "Invalid target" }, 400, true);
        let body = {};
        try { body = await request.json(); } catch (e) {}
        const row = contentPayload(body, target, uid, true);
        if (!row.ok) return reply({ error: row.error }, 400, true);
        const { data, error } = await sb.from(target).update(row.data).eq("id", id).select("*").single();
        if (error) return reply({ error: error.message || "Update failed" }, error.code === "PGRST116" ? 404 : 500, true);
        if (!data) return reply({ error: "Content not found" }, 404, true);
        return reply(data, 200, true);
      }

      if (contentMatch && request.method === "DELETE") {
        const target = contentMatch[1];
        const id = contentMatch[2];
        if (!ALLOWED.has(target)) return reply({ error: "Invalid target" }, 400, true);
        const { data: row, error: readError } = await sb.from(target).select("*").eq("id", id).single();
        if (readError) return reply({ error: readError.message || "Lookup failed" }, 500, true);
        if (row && bucket) {
          const keys = new Set([row.media_key, row.poster_key, row.preview_key].filter(key => typeof key === "string" && key && isUserMediaKey(key)));
          const processedPrefix = String(row.processed_key || "");
          if (processedPrefix.startsWith("media/") && !processedPrefix.includes("..")) {
            let cursor;
            for (let page = 0; page < 100; page++) {
              const listed = await bucket.list({ prefix: processedPrefix.replace(/\/+$/, "") + "/", limit: 1000, cursor });
              (listed.objects || []).forEach(object => { if (isUserMediaKey(object.key)) keys.add(object.key); });
              if (!listed.truncated || !listed.cursor) break;
              cursor = listed.cursor;
            }
          }
          for (const key of keys) {
            try { await bucket.delete(key); } catch (deleteError) { console.warn("R2 cleanup failed", deleteError && deleteError.message); }
          }
        }
        const { error } = await sb.from(target).delete().eq("id", id);
        if (error) return reply({ error: error.message || "Delete failed" }, 500, true);
        return new Response(null, { status: 204, headers: cors(true, origin, env) });
      }

      return reply({ error: "Not found" }, 404, true);
    }

    return reply({ error: "Not found" }, 404);
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runScheduledIntelligence(env, controller.scheduledTime));
  }
};

const ALLOWED = new Set(["posts", "photos", "videos"]);
const PUBLIC_MEDIA_BASE = "https://pub-cf880c90c5ff4ca697baac59284a6024.r2.dev";


function looksLikePersonalData(value) {
  const text = String(value || "");
  return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text) ||
    /(?:\+?256|0)(?:7\d{8}|3\d{8})\b/.test(text) ||
    /\b\d{9,}\b/.test(text) ||
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i.test(text) ||
    /\b(student|learner|reporter|complainant)\s+(name|id|phone|email|address)\b/i.test(text);
}

function safeError(error) {
  const message = String(error && error.message || error || "Unknown error");
  return message.slice(0, 240).replace(/[\r\n]/g, " ");
}

function supabaseRestUrl(env, table, params) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Missing Supabase service configuration");
  const url = new URL(env.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/" + table);
  Object.entries(params || {}).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  return url;
}

async function intelligenceRequest(env, table, params, options = {}) {
  const url = supabaseRestUrl(env, table, params);
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
      ...(options.prefer ? { Prefer: options.prefer } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!response.ok) throw new Error(data && (data.message || data.error || data.hint) || "Supabase request failed (" + response.status + ")");
  return data;
}

async function intelligenceSelect(env, table, columns, order, limit) {
  return await intelligenceRequest(env, table, { select: columns, order, limit });
}

async function exactTableCount(env, table) {
  const url = supabaseRestUrl(env, table, { select: "id" });
  const response = await fetch(url, { method: "HEAD", headers: {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
    Prefer: "count=exact",
    Range: "0-0"
  }});
  if (!response.ok) throw new Error(table + " count failed (" + response.status + ")");
  const range = response.headers.get("Content-Range") || "";
  const match = range.match(/\/(\d+)$/);
  if (!match) throw new Error(table + " count was not returned");
  return Number(match[1]);
}

async function intelligenceMetrics(env, bucket, period = null) {
  const metrics = { posts: null, photos: null, videos: null, open_reports: null, r2_objects: null, r2_bytes: null, r2_available: !!bucket, warnings: [] };
  for (const [key, table] of [["posts","posts"],["photos","photos"],["videos","videos"],["open_reports","content_reports"]]) {
    try {
      const params = table === "content_reports" ? { select:"id", status:"eq.open" } : { select:"id" };
      if (period && table !== "content_reports") {
        const endExclusive = new Date(new Date(period.end + "T00:00:00Z").getTime() + 86400000).toISOString();
        params.and = "(created_at.gte." + period.start + "T00:00:00Z,created_at.lt." + endExclusive + ")";
      }
      const url = supabaseRestUrl(env, table, params);
      const response = await fetch(url, { method:"HEAD", headers:{
        apikey:env.SUPABASE_SERVICE_ROLE_KEY, Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,
        Prefer:"count=exact", Range:"0-0"
      }});
      if (!response.ok) throw new Error("HTTP " + response.status);
      const match=(response.headers.get("Content-Range")||"").match(/\/(\d+)$/);
      if(!match) throw new Error("Exact count unavailable");
      metrics[key]=Number(match[1]);
    } catch(e) { metrics.warnings.push(key + ": " + safeError(e)); }
  }
  metrics.report_reasons = {};
  for (const reason of ["private_info","bullying","inappropriate","spam","other"]) {
    try {
      const params = { select:"id", status:"eq.open", reason:"eq."+reason };
      if (period) {
        const endExclusive = new Date(new Date(period.end + "T00:00:00Z").getTime() + 86400000).toISOString();
        params.and = "(created_at.gte." + period.start + "T00:00:00Z,created_at.lt." + endExclusive + ")";
      }
      const url = supabaseRestUrl(env, "content_reports", params);
      const response = await fetch(url, { method:"HEAD", headers:{
        apikey:env.SUPABASE_SERVICE_ROLE_KEY, Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,
        Prefer:"count=exact", Range:"0-0"
      }});
      if (!response.ok) throw new Error("HTTP " + response.status);
      const match=(response.headers.get("Content-Range")||"").match(/\/(\d+)$/);
      if (!match) throw new Error("Exact count unavailable");
      metrics.report_reasons[reason]=Number(match[1]);
    } catch(e) { metrics.report_reasons[reason]=null; metrics.warnings.push("Report category "+reason+": "+safeError(e)); }
  }
  if (bucket) {
    try {
      let cursor;
      let count=0, bytes=0, pages=0, truncated=false;
      do {
        const page=await bucket.list({limit:1000,cursor});
        for (const object of (page.objects||[])) { count++; bytes += Number(object.size)||0; }
        pages++; truncated=!!page.truncated; cursor=page.cursor;
      } while (truncated && cursor && pages<10);
      metrics.r2_objects=count;
      metrics.r2_bytes=bytes;
      metrics.r2_inventory_truncated=truncated;
      if(truncated) metrics.warnings.push("R2 inventory capped at 10,000 objects; totals are partial.");
    } catch(e) { metrics.r2_available=false; metrics.warnings.push("R2 inventory: "+safeError(e)); }
  }
  return metrics;
}

function reportPeriod(type, now) {
  const date = new Date(now);
  const end = new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));
  let start = new Date(end);
  if(type==="daily") { end.setUTCDate(end.getUTCDate()-1); start=new Date(end); }
  else if(type==="weekly") {
    const day=end.getUTCDay();
    const daysSinceMonday=(day+6)%7;
    start.setUTCDate(start.getUTCDate()-daysSinceMonday-7);
    end.setUTCDate(end.getUTCDate()-daysSinceMonday-1);
  } else if(type==="monthly") {
    start=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()-1,1));
    end.setUTCDate(0);
  }
  return { start:start.toISOString().slice(0,10), end:end.toISOString().slice(0,10) };
}

async function runIntelligenceReport(env, type, now, triggerType, uid, bucket) {
  const period=reportPeriod(type,now);
  const metrics=await intelligenceMetrics(env,bucket,period);
  const warnings=metrics.warnings||[];
  let summary=null;
  let aiUsed=false;
  if(env.AI && typeof env.AI.run==="function") {
    try {
      const output=await env.AI.run(env.AI_MODEL||"@cf/meta/llama-3.1-8b-instruct",{
        messages:[
          {role:"system",content:"Write a short factual operational summary for HSHS World administrators using only the aggregate metrics supplied. Never infer missing values, identify students, or make disciplinary recommendations. Explicitly mention unavailable or partial figures."},
          {role:"user",content:JSON.stringify({report_type:type,period,metrics})}
        ]
      });
      summary=String(output&&(output.response||output.result)||"").slice(0,1800)||null;
      aiUsed=!!summary;
    } catch(e) { warnings.push("AI summary unavailable: "+safeError(e)); }
  }
  const status=warnings.length?"partial":"complete";
  const payload={report_type:type,period_start:period.start,period_end:period.end,status,metrics,summary,ai_used:aiUsed,warnings,created_at:new Date().toISOString(),created_by:uid||null};
  const saved=await intelligenceRequest(env,"hshs_admin_reports",{on_conflict:"report_type,period_start,period_end"},{method:"POST",body:payload,prefer:"resolution=merge-duplicates,return=representation"});
  const report=Array.isArray(saved)?saved[0]:saved;
  try {
    await intelligenceRequest(env,"hshs_automation_runs",{}, {method:"POST",body:{job_name:"report-"+type,trigger_type:triggerType,status,started_at:new Date().toISOString(),finished_at:new Date().toISOString(),report_id:report&&report.id||null,details:{period,warnings}},prefer:"return=minimal"});
  } catch(e) { console.warn("Automation log write failed",safeError(e)); }
  return {report,message:type+" report saved for "+period.start+" to "+period.end+(warnings.length?" with partial data.":".")};
}

async function runScheduledIntelligence(env, scheduledTime) {
  const now=new Date(scheduledTime||Date.now());
  const jobs=[["daily",now]];
  if(now.getUTCDay()===1) jobs.push(["weekly",now]);
  if(now.getUTCDate()===1) jobs.push(["monthly",now]);
  for(const [type,at] of jobs) {
    try { await runIntelligenceReport(env,type,at,"scheduled",null,env.MEDIA_BUCKET||env.MEDIA||env.BUCKET||env.hshs_world_media); }
    catch(e) { console.error("Scheduled Intelligence Centre job failed",type,safeError(e)); }
  }
}

function isAllowedHeroImage(value) {
  const url = String(value || "").trim();
  return /^https:\/\/pub-cf880c90c5ff4ca697baac59284a6024\.r2\.dev\/(?:admin|assets)\/[a-zA-Z0-9._/-]+$/i.test(url) && !url.includes("..");
}

function isAllowedMediaRef(value) {
  const ref = String(value || "").trim();
  if (!ref) return true;
  if (/^(blob:|data:)/i.test(ref)) return false;
  if (/^https?:\/\//i.test(ref)) return ref.startsWith(PUBLIC_MEDIA_BASE + "/");
  return /^\/assets\/[a-z0-9._/-]+$/i.test(ref) && !ref.includes("..");
}

function isAdmin(token, env) {
  const email = String(token && token.email || "").trim().toLowerCase();
  const allowEmails = String(env.ADMIN_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  return !!(token && token.emailVerified === true && email && allowEmails.includes(email));
}
function normalizeType(value) {
  return String(value || "").split(";")[0].trim().toLowerCase();
}
function isUserMediaKey(key) {
  return /^(photos|videos|profiles|thumbnails|media)\/[a-zA-Z0-9._/-]+$/.test(String(key || "")) && !String(key).includes("..");
}
async function assertCanWrite(bucket, uid, key) {
  try {
    const existing = await bucket.head(key);
    if (existing && existing.customMetadata && existing.customMetadata.uid !== uid) return { ok: false, status: 403, error: "You do not own this media object." };
    if (existing && (!existing.customMetadata || !existing.customMetadata.uid)) return { ok: false, status: 403, error: "Existing media ownership is unverified; overwrite blocked." };
    return { ok: true };
  } catch (e) {
    return { ok: false, status: 503, error: "Unable to verify media ownership." };
  }
}

function supabaseClient(env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase config");

  function addFilters(query, filters) {
    filters.forEach(({ col, val }) => query.searchParams.append(col, "eq." + String(val)));
  }
  function normalizeRows(data, single) {
    return single ? (Array.isArray(data) ? (data[0] || null) : data) : data;
  }
  function responseError(data, response) {
    return response.ok ? null : (data || { message: response.statusText || "Supabase request failed", status: response.status });
  }

  return {
    from(table) {
      return {
        select(cols) {
          const state = { filters: [], order: null, limit: null, single: false, columns: cols || "*" };
          const builder = {
            eq(col, val) { state.filters.push({ col, val }); return builder; },
            order(col, opts) { state.order = { col, opts }; return builder; },
            limit(value) {
              const n = Number(value);
              if (Number.isSafeInteger(n) && n > 0) state.limit = n;
              return builder;
            },
            single() { state.single = true; return builder; },
            maybeSingle() { state.single = true; return builder; },
            then(resolve, reject) {
              const execute = async () => {
                const query = new URL(url + "/rest/v1/" + table);
                query.searchParams.set("select", state.columns);
                addFilters(query, state.filters);
                if (state.order) query.searchParams.set("order", state.order.col + "." + (state.order.opts?.ascending === false ? "desc" : "asc"));
                if (state.limit !== null) query.searchParams.set("limit", String(state.limit));
                const response = await fetch(query, {
                  headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }
                });
                const data = await response.json().catch(() => null);
                return { data: normalizeRows(data, state.single), error: responseError(data, response) };
              };
              return execute().then(resolve, reject);
            }
          };
          return builder;
        },
        insert(payload) {
          return {
            select() { return this; },
            async single() {
              const response = await fetch(url + "/rest/v1/" + table, {
                method: "POST",
                headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation" },
                body: JSON.stringify(payload)
              });
              const data = await response.json().catch(() => null);
              return { data: normalizeRows(data, true), error: responseError(data, response) };
            }
          };
        },
        update(payload) {
          const filters = [];
          const builder = {
            eq(col, val) { filters.push({ col, val }); return builder; },
            select() { return builder; },
            async single() { return execute(true); },
            async maybeSingle() { return execute(true); }
          };
          async function execute(single) {
            const query = new URL(url + "/rest/v1/" + table);
            addFilters(query, filters);
            const response = await fetch(query, {
              method: "PATCH",
              headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation" },
              body: JSON.stringify(payload)
            });
            const data = await response.json().catch(() => null);
            return { data: normalizeRows(data, single), error: responseError(data, response) };
          }
          return builder;
        },
        delete() {
          const filters = [];
          const builder = {
            eq(col, val) { filters.push({ col, val }); return builder; },
            then(resolve, reject) {
              const execute = async () => {
                const query = new URL(url + "/rest/v1/" + table);
                addFilters(query, filters);
                const response = await fetch(query, {
                  method: "DELETE",
                  headers: { apikey: key, Authorization: "Bearer " + key }
                });
                const error = response.ok ? null : await response.json().catch(() => ({ message: response.statusText }));
                return { error };
              };
              return execute().then(resolve, reject);
            }
          };
          return builder;
        }
      };
    }
  };
}

function studentContentPayload(body, target, uid, verifiedName) {
  const title = String(body.title || "").trim().slice(0, 200);
  const description = String(body.description || body.caption || "").trim().slice(0, 2000);
  const category = String(body.category || "events").trim().slice(0, 40);
  const imageUrl = String(body.image_url || body.imageUrl || body.image || "").trim().slice(0, 1000);
  const videoUrl = String(body.video_url || body.videoUrl || "").trim().slice(0, 1000);
  const thumbnailUrl = String(body.thumbnail_url || body.thumbnailUrl || imageUrl).trim().slice(0, 1000);
  const mediaKey = String(body.media_key || body.mediaKey || "").trim().slice(0, 500);
  const posterKey = String(body.poster_key || body.posterKey || "").trim().slice(0, 500);
  const processedKey = String(body.processed_key || body.processedKey || "").trim().slice(0, 500);
  if (![imageUrl, videoUrl, thumbnailUrl].every(isAllowedMediaRef)) return { ok: false, error: "Media must use HSHS R2 or a local /assets/ path." };
  const submittedKeys = new Set([mediaKey, posterKey, processedKey].filter(Boolean));
  for (const ref of [imageUrl, videoUrl, thumbnailUrl]) {
    if (ref.startsWith(PUBLIC_MEDIA_BASE + "/")) {
      const refKey = ref.slice((PUBLIC_MEDIA_BASE + "/").length);
      if (!submittedKeys.has(refKey)) return { ok: false, error: "R2 media URL must match an uploaded media key." };
    }
  }
  for (const key of [mediaKey, posterKey, processedKey]) {
    if (key && (!isUserMediaKey(key) || key.startsWith("admin/"))) return { ok: false, error: "Invalid media object key." };
  }
  if (target === "photos" && !mediaKey) return { ok: false, error: "Photo requires an uploaded R2 object." };
  if (target === "videos" && !mediaKey) return { ok: false, error: "Video requires an uploaded R2 object." };
  if (target === "posts" && !description && !mediaKey && !imageUrl) return { ok: false, error: "Post requires text or uploaded media." };
  const width = body.width == null ? null : Number(body.width);
  const height = body.height == null ? null : Number(body.height);
  if (width !== null && (!Number.isSafeInteger(width) || width <= 0 || width > 20000)) return { ok: false, error: "Invalid media width." };
  if (height !== null && (!Number.isSafeInteger(height) || height <= 0 || height > 20000)) return { ok: false, error: "Invalid media height." };
  const eventId = body.event_id || body.eventId || null;
  if (eventId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(eventId))) return { ok: false, error: "Invalid event id." };

  const row = {
    title: title || (target === "photos" ? "Photo" : target === "videos" ? "Video" : "Untitled moment"),
    description,
    category,
    class_tag: null,
    image: imageUrl || thumbnailUrl || "",
    image_url: imageUrl || "",
    thumbnail_url: thumbnailUrl || "",
    media_key: mediaKey,
    media_provider: mediaKey ? "cloudflare-r2" : null,
    author: String(verifiedName || "HSHS Student").trim().slice(0, 80) || "HSHS Student",
    author_id: uid,
    featured: false,
    likes: 0,
    views: 0,
    comments: 0,
    status: "published",
    width,
    height,
    event_id: eventId ? String(eventId) : null
  };
  if (target === "posts") {
    row.author_role = "user";
    row.is_official = false;
    row.shares = 0;
    const type = String(body.type || "photo").toLowerCase();
    row.type = ["photo", "video", "text"].includes(type) ? type : "photo";
    row.destinations = Array.isArray(body.destinations) ? body.destinations.filter(v => ["gallery", "photos", "vibe", "buzz", "spotlight", "memories", "trending"].includes(v)).slice(0, 8) : ["gallery"];
    row.sound_id = body.sound_id || body.soundId || null;
    row.filter = body.filter ? String(body.filter).slice(0, 40) : null;
  }
  if (target === "videos") {
    row.video_url = videoUrl || "";
    row.poster_key = posterKey || null;
    row.duration = body.duration == null ? null : String(body.duration).slice(0, 40);
    row.shares = 0;
  }
  if (processedKey) row.processed_key = processedKey;
  const altText = body.alt_text || body.altText;
  if (altText) row.alt_text = String(altText).slice(0, 150);
  return { ok: true, data: row };
}

function contentPayload(body, target, uid, partial = false) {
  if (partial) {
    const data = {};
    const fields = ["title", "description", "category", "class_tag", "image_url", "thumbnail_url", "video_url", "media_key", "width", "height", "featured", "event_id"];
    for (const field of fields) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
      if (field === "title") data.title = String(body.title ?? "").slice(0, 200);
      else if (field === "description") data.description = String(body.description ?? "").slice(0, 2000);
      else if (field === "category") data.category = String(body.category ?? "").slice(0, 40);
      else if (field === "class_tag") data.class_tag = null;
      else if (field === "image_url" || field === "thumbnail_url" || field === "video_url") {
        const ref = String(body[field] ?? "").slice(0, 1000);
        if (!isAllowedMediaRef(ref)) return { ok: false, error: "Media must be uploaded to HSHS Cloudflare R2 or use a local /assets/ path." };
        data[field] = ref;
        if (field === "image_url") data.image = ref;
      } else if (field === "media_key") {
        const key = String(body.media_key ?? "").slice(0, 500);
        if (key && (/^(blob:|data:|https?:)/i.test(key) || key.startsWith("/") || key.includes(".."))) return { ok: false, error: "media_key must be a relative R2 object key." };
        data.media_key = key;
        if (key) data.media_provider = "cloudflare-r2";
      } else if (field === "width" || field === "height") {
        const n = Number(body[field]);
        if (!Number.isSafeInteger(n) || n <= 0) return { ok: false, error: "Invalid media dimensions" };
        data[field] = n;
      } else if (field === "event_id") {
        const eventId = body.event_id == null || body.event_id === "" ? null : String(body.event_id);
        if (eventId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)) return { ok: false, error: "Invalid event id" };
        data.event_id = eventId;
      } else if (field === "featured") {
        if (typeof body.featured !== "boolean") return { ok: false, error: "featured must be boolean" };
        data.featured = body.featured;
      }
    }
    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      const allowedStatus = target === "posts" ? ["draft", "published", "hidden"] : ["published", "hidden"];
      if (!allowedStatus.includes(body.status)) return { ok: false, error: "Invalid status" };
      data.status = body.status;
    }
    if (target !== "videos") data.updated_at = new Date().toISOString();
    return { ok: true, data };
  }

  const title = String(body.title || "").slice(0, 200);
  const description = String(body.description || "").slice(0, 2000);
  const category = String(body.category || "events").slice(0, 40);
  const class_tag = null;
  const type = String(body.type || (target === "videos" ? "video" : "photo")).slice(0, 20);
  const image_url = String(body.image_url || body.image || "").slice(0, 1000);
  const video_url = String(body.video_url || "").slice(0, 1000);
  const thumbnail_url = String(body.thumbnail_url || image_url || "").slice(0, 1000);
  const media_key = String(body.media_key || body.mediaKey || "").slice(0, 500);
  const poster_key = String(body.poster_key || "").slice(0, 500);
  if (poster_key && (/^(blob:|data:|https?:)/i.test(poster_key) || poster_key.startsWith("/") || poster_key.includes(".."))) return { ok: false, error: "poster_key must be a relative R2 object key." };
  if (![image_url, thumbnail_url, video_url].every(isAllowedMediaRef)) return { ok: false, error: "Media must be uploaded to HSHS Cloudflare R2 or use a local /assets/ path." };
  if (media_key && (/^(blob:|data:|https?:)/i.test(media_key) || media_key.startsWith("/") || media_key.includes(".."))) return { ok: false, error: "media_key must be a relative R2 object key." };
  const width = Number.isSafeInteger(Number(body.width)) && Number(body.width) > 0 ? Number(body.width) : null;
  const height = Number.isSafeInteger(Number(body.height)) && Number(body.height) > 0 ? Number(body.height) : null;
  if (target === "photos" && !image_url && !media_key) return { ok: false, error: "Photo requires media" };
  if (target === "videos" && !video_url && !media_key) return { ok: false, error: "Video requires media" };
  if (target === "posts" && !description && !image_url && !media_key) return { ok: false, error: "Description or media required" };
  const event_id = body.event_id == null || body.event_id === "" ? null : String(body.event_id);
  if (event_id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(event_id)) return { ok: false, error: "Invalid event id" };
  const data = { title: title || (target === "photos" ? "Photo" : target === "videos" ? "Video" : "Untitled"), description, category, class_tag, image: image_url, image_url, thumbnail_url, media_key, media_provider: media_key ? "cloudflare-r2" : null, width, height, author: body.author || "HSHS Admin", author_id: uid, event_id };
  if (target !== "videos") data.updated_at = new Date().toISOString();
  if (poster_key && target === "videos") data.poster_key = poster_key;
  if (target === "posts") { data.type = type; data.status = ["draft", "published", "hidden"].includes(body.status) ? body.status : "published"; data.is_official = true; data.author_role = "admin"; }
  if (target === "videos") { data.video_url = video_url; }
  if (body.feature) { data.featured = true; data.featured_at = new Date().toISOString(); }
  return { ok: true, data };
}

function validatePost(body, partial = false) {
  if (partial) {
    const data = {};
    const fields = ["title", "description", "category", "class_tag", "status", "image_url", "thumbnail_url", "video_url", "media_key", "width", "height", "featured"];
    for (const field of fields) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
      if (field === "status") {
        if (!["draft", "published"].includes(body.status)) return { ok: false, error: "Invalid status" };
        data.status = body.status;
      } else if (field === "title") data.title = String(body.title ?? "").slice(0, 200);
      else if (field === "description") data.description = String(body.description ?? "").slice(0, 2000);
      else if (field === "category") data.category = String(body.category ?? "").slice(0, 40);
      else if (field === "class_tag") data.class_tag = String(body.class_tag ?? "").slice(0, 40);
      else if (["image_url", "thumbnail_url", "video_url"].includes(field)) {
        const ref = String(body[field] ?? "").slice(0, 1000);
        if (!isAllowedMediaRef(ref)) return { ok: false, error: "Media must be uploaded to HSHS Cloudflare R2 or use a local /assets/ path." };
        data[field] = ref;
      } else if (field === "media_key") {
        const key = String(body.media_key ?? "").slice(0, 500);
        if (key && (/^(blob:|data:|https?:)/i.test(key) || key.startsWith("/") || key.includes(".."))) return { ok: false, error: "media_key must be a relative R2 object key." };
        data.media_key = key;
        if (key) data.media_provider = "cloudflare-r2";
      } else if (field === "width" || field === "height") {
        const n = Number(body[field]);
        if (!Number.isSafeInteger(n) || n <= 0) return { ok: false, error: "Invalid media dimensions" };
        data[field] = n;
      } else if (field === "featured") {
        if (typeof body.featured !== "boolean") return { ok: false, error: "featured must be boolean" };
        data.featured = body.featured;
      }
    }
    data.updated_at = new Date().toISOString();
    return { ok: true, data };
  }
  const title = String(body.title || "").slice(0, 200);
  const description = String(body.description || "").slice(0, 2000);
  const status = body.status || "draft";
  if (!["draft", "published"].includes(status)) return { ok: false, error: "Invalid status" };
  if (![body.image_url, body.thumbnail_url].every(isAllowedMediaRef)) return { ok: false, error: "Media must be uploaded to HSHS Cloudflare R2 or use a local /assets/ path." };
  if (body.media_key && (/^(blob:|data:|https?:)/i.test(String(body.media_key)) || String(body.media_key).startsWith("/") || String(body.media_key).includes(".."))) return { ok: false, error: "media_key must be a relative R2 object key." };
  if (!description && !body.media_key && !body.image_url) return { ok: false, error: "Description or media required" };
  return { ok: true, data: { title: title || "Untitled", description, type: body.type || "photo", class_tag: null, image_url: body.image_url || "", thumbnail_url: body.thumbnail_url || body.image_url || "", media_key: body.media_key || "", media_provider: body.media_key ? "cloudflare-r2" : null, status, author: body.author || "HSHS Admin" } };
}

function decodeBase64Url(input) {
  let s = String(input).replace(/-/g, "+").replace(/_/g, "/");
  s += "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
function decodeJwtJson(segment) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(segment)));
}
async function verifyFirebaseToken(request) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return { ok: false, status: 401, error: "Missing token" };
  const token = auth.slice(7);
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { ok: false, status: 401, error: "Invalid token" };
    const header = decodeJwtJson(parts[0]);
    const payload = decodeJwtJson(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== "RS256") return { ok: false, status: 401, error: "Unsupported token algorithm" };
    if (payload.iss !== ISSUER || payload.aud !== PROJECT_ID) return { ok: false, status: 401, error: "Bad iss/aud" };
    if (!Number.isFinite(payload.exp) || payload.exp <= now) return { ok: false, status: 401, error: "Expired" };
    if (!Number.isFinite(payload.iat) || payload.iat > now) return { ok: false, status: 401, error: "Invalid issued-at time" };
    if (!payload.sub || typeof payload.sub !== "string") return { ok: false, status: 401, error: "No sub" };
    if (payload.firebase && payload.firebase.sign_in_provider === "anonymous") return { ok: false, status: 401, error: "Anonymous not allowed" };
    let keys = await getGoogleCerts();
    let jwk = keys.find(k => k.kid === header.kid);
    if (!jwk) { keys = await getGoogleCerts(true); jwk = keys.find(k => k.kid === header.kid); }
    if (!jwk) return { ok: false, status: 401, error: "Unknown kid" };
    const signingInput = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const signature = decodeBase64Url(parts[2]);
    const cryptoKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, signature, signingInput);
    if (!valid) return { ok: false, status: 401, error: "Bad signature" };
    return { ok: true, uid: payload.sub, email: payload.email || "", name: payload.name || "", emailVerified: payload.email_verified === true };
  } catch (e) { return { ok: false, status: 401, error: "Token verify failed" }; }
}
async function getGoogleCerts(force = false) {
  if (!force && certsCache.keys && Date.now() < certsCache.expires) return certsCache.keys;
  const res = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
  if (!res.ok) throw new Error("Google JWK fetch failed");
  const json = await res.json();
  const keys = Array.isArray(json.keys) ? json.keys : [];
  const cacheControl = res.headers.get("Cache-Control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  certsCache = { keys, expires: Date.now() + Math.max(0, maxAge) * 1000 };
  return keys;
}

function cors(admin = false, origin = "", env = {}) {
  const configured = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const allowed = [ALLOWED_ORIGIN, ...configured];
  const headers = {
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (origin && allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(data, status = 200, admin = false, origin = "", env = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ "Content-Type": "application/json" }, cors(admin, origin, env))
  });
}
