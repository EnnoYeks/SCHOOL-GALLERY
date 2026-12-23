const path = require("path");
const fs = require("fs");
const express = require("express");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const app = express();
app.disable("x-powered-by");

// Load redirects and rewrites from vercel.json so routes stay in sync.
let vercelConfig = { redirects: [], rewrites: [] };
try {
  vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
} catch (err) {
  console.warn("[server] Could not read vercel.json:", err.message);
}

const redirectMap = new Map(
  (vercelConfig.redirects || []).map((entry) => [
    entry.source,
    { destination: entry.destination, permanent: entry.permanent !== false }
  ])
);

const rewriteMap = new Map(
  (vercelConfig.rewrites || []).map((entry) => [entry.source, entry.destination])
);

// Non-public server/config/tooling paths must never be exposed by static serving.
const BLOCKED_PREFIXES = new Set([
  "api",
  "scripts",
  "supabase",
  "tools",
  "tests",
  "worker",
  "node_modules",
  "docs"
]);

const BLOCKED_ROOT_FILES = new Set([
  "server.js",
  "package.json",
  "package-lock.json",
  "vercel.json",
  "firebase.json",
  "firestore.rules",
  "firestore.indexes.json",
  "wrangler.staging.toml",
  "requirements.txt"
]);

function isBlockedPath(reqPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(reqPath || "/");
  } catch {
    return true;
  }
  const normalized = decoded.replace(/\\/g, "/");
  if (normalized.includes("\0") || normalized.split("/").includes("..")) {
    return true;
  }
  const segments = normalized.split("/").filter(Boolean);
  if (!segments.length) return false;
  if (segments.some((seg) => seg.startsWith("."))) return true;
  const first = segments[0].toLowerCase();
  if (BLOCKED_PREFIXES.has(first)) return true;
  if (segments.length === 1 && BLOCKED_ROOT_FILES.has(first)) return true;
  const lower = normalized.toLowerCase();
  if (lower.endsWith(".sql") || lower.endsWith(".md")) return true;
  return false;
}

function safeResolve(relPath) {
  const cleanRel = String(relPath || "").replace(/^\/+/, "");
  const resolved = path.resolve(ROOT, cleanRel);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function hasServerSupabaseEnv() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function wrapApiHandler(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res);
    } catch (err) {
      next(err);
    }
  };
}

// Baseline security and caching headers (frame-ancestors/X-Frame-Options omitted for preview iframe).
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  const p = req.path;
  if (p === "/" || p.endsWith(".html") || p.startsWith("/js/") || p.startsWith("/css/")) {
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  }
  next();
});

// Parse JSON payloads for API endpoints.
app.use("/api", express.json({ limit: "2mb" }));

// Mount existing Vercel-style API handlers.
app.all("/api/slots", wrapApiHandler((req, res) => {
  if (req.method === "GET" && !hasServerSupabaseEnv()) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ slots: [] });
  }
  return require("./api/slots")(req, res);
}));

app.all("/api/spotlight", wrapApiHandler((req, res) => {
  if (req.method === "GET" && !hasServerSupabaseEnv()) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ hall: [], anniversary: null });
  }
  return require("./api/spotlight")(req, res);
}));

app.all("/api/site-config", wrapApiHandler((req, res) => require("./api/site-config")(req, res)));
app.all("/api/admin/site-config", wrapApiHandler((req, res) => require("./api/admin/site-config")(req, res)));
app.all("/api/admin/media", wrapApiHandler((req, res) => require("./api/admin/media")(req, res)));
app.all("/api/admin/spotlight", wrapApiHandler((req, res) => require("./api/admin/spotlight")(req, res)));

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

// Apply vercel.json redirects.
app.use((req, res, next) => {
  const redirect = redirectMap.get(req.path);
  if (!redirect) return next();
  const qIndex = req.originalUrl.indexOf("?");
  const query = qIndex >= 0 ? req.originalUrl.slice(qIndex) : "";
  return res.redirect(redirect.permanent ? 301 : 302, redirect.destination + query);
});

// Helper to serve clean URLs (directory index.html or sibling .html).
function sendCleanHtml(res, urlPath) {
  const trimmed = String(urlPath || "/").replace(/\/+$/, "") || "/";
  if (trimmed === "/") {
    const rootIndex = path.join(ROOT, "index.html");
    if (fs.existsSync(rootIndex)) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.sendFile(rootIndex);
      return true;
    }
    return false;
  }

  const candidate = safeResolve(trimmed);
  if (!candidate) return false;

  try {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      const idx = path.join(candidate, "index.html");
      if (fs.existsSync(idx) && fs.statSync(idx).isFile()) {
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        res.sendFile(idx);
        return true;
      }
    }
    const htmlFile = safeResolve(trimmed + ".html");
    if (htmlFile && fs.existsSync(htmlFile) && fs.statSync(htmlFile).isFile()) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.sendFile(htmlFile);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

// Block private/server files from static exposure.
app.use((req, res, next) => {
  if (isBlockedPath(req.path)) {
    const notFoundPage = path.join(ROOT, "404.html");
    if (fs.existsSync(notFoundPage)) {
      return res.status(404).sendFile(notFoundPage);
    }
    return res.status(404).send("Not found");
  }
  next();
});

// Apply vercel.json rewrites (serve destination HTML without changing browser URL).
app.use((req, res, next) => {
  const destination = rewriteMap.get(req.path);
  if (!destination) return next();
  if (sendCleanHtml(res, destination)) return;
  next();
});

// Serve static assets from repository root.
app.use(express.static(ROOT, {
  index: "index.html",
  dotfiles: "ignore",
  redirect: false,
  fallthrough: true
}));

// Handle clean URLs for both /page and /page/ without redirect loops.
app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (sendCleanHtml(res, req.path)) return;
  next();
});

// 404 fallback.
app.use((req, res) => {
  const notFoundPage = path.join(ROOT, "404.html");
  if (req.accepts("html") && fs.existsSync(notFoundPage)) {
    return res.status(404).sendFile(notFoundPage);
  }
  return res.status(404).send("Not found");
});

// Error handler.
app.use((err, req, res, _next) => {
  console.error("[server] Request error:", err && err.message ? err.message : err);
  if (req.path.startsWith("/api/")) {
    return res.status(err.status || 500).json({ error: "Internal server error" });
  }
  return res.status(err.status || 500).send("Internal server error");
});

app.listen(PORT, HOST, () => {
  console.log(`HSHS World server listening on http://${HOST}:${PORT}`);
  if (!hasServerSupabaseEnv()) {
    console.warn("[server] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — /api/slots and GET /api/spotlight return empty fallbacks.");
  }
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.warn("[server] FIREBASE_SERVICE_ACCOUNT not set — server-verified admin/nomination endpoints require configuration.");
  }
});
