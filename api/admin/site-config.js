const { requireAdmin } = require("../_auth");
const { supabaseAdmin } = require("../_supabase");
const { DEFAULT_CONFIG } = require("../site-config");

const PALETTES = new Set([
  "amethyst",
  "royal-sapphire",
  "midnight-emerald",
  "sunset-coral",
  "arctic-ice",
  "champagne-gold",
  "dusty-rose",
  "cyber-lime",
  "teal-ocean",
  "burnt-copper"
]);

const TONES = new Set(["info", "accent", "success", "warning"]);

function cleanText(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

function cleanUrl(value, fallback = "") {
  const raw = cleanText(value, 300);
  if (!raw) return fallback;
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
  } catch (_) {}
  return fallback;
}

function cleanDate(value, fallback) {
  const raw = cleanText(value, 10);
  if (!raw) return fallback;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return fallback;
  const parsed = new Date(raw + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw ? raw : fallback;
}

function sanitizeConfig(input) {
  const src = input && typeof input === "object" ? input : {};
  const b = src.branding && typeof src.branding === "object" ? src.branding : {};
  const t = src.theme && typeof src.theme === "object" ? src.theme : {};
  const a = src.announcement && typeof src.announcement === "object" ? src.announcement : {};
  const h = src.hero && typeof src.hero === "object" ? src.hero : {};
  const f = src.features && typeof src.features === "object" ? src.features : {};

  const palette = cleanText(t.palette, 40).toLowerCase();
  const tone = cleanText(a.tone, 20).toLowerCase();

  return {
    branding: {
      siteName: cleanText(b.siteName, 60) || DEFAULT_CONFIG.branding.siteName,
      schoolName: cleanText(b.schoolName, 120) || DEFAULT_CONFIG.branding.schoolName,
      motto: cleanText(b.motto, 120) || DEFAULT_CONFIG.branding.motto,
      email: cleanText(b.email, 120) || DEFAULT_CONFIG.branding.email,
      phone: cleanText(b.phone, 40) || DEFAULT_CONFIG.branding.phone,
      address: cleanText(b.address, 160) || DEFAULT_CONFIG.branding.address,
      anniversaryDate: cleanDate(b.anniversaryDate, DEFAULT_CONFIG.branding.anniversaryDate),
      footerTagline: cleanText(b.footerTagline, 240) || DEFAULT_CONFIG.branding.footerTagline
    },
    theme: {
      palette: PALETTES.has(palette) ? palette : DEFAULT_CONFIG.theme.palette,
      enableParticles: t.enableParticles !== false
    },
    announcement: {
      enabled: a.enabled === true,
      text: cleanText(a.text, 240),
      ctaLabel: cleanText(a.ctaLabel, 40),
      ctaUrl: cleanUrl(a.ctaUrl, ""),
      tone: TONES.has(tone) ? tone : "info"
    },
    hero: {
      pill: cleanText(h.pill, 40) || DEFAULT_CONFIG.hero.pill,
      title: cleanText(h.title, 60) || DEFAULT_CONFIG.hero.title,
      subtitle: cleanText(h.subtitle, 180) || DEFAULT_CONFIG.hero.subtitle,
      description: cleanText(h.description, 260) || DEFAULT_CONFIG.hero.description,
      primaryLabel: cleanText(h.primaryLabel, 40) || DEFAULT_CONFIG.hero.primaryLabel,
      primaryUrl: cleanUrl(h.primaryUrl, DEFAULT_CONFIG.hero.primaryUrl),
      secondaryLabel: cleanText(h.secondaryLabel, 40) || DEFAULT_CONFIG.hero.secondaryLabel,
      secondaryUrl: cleanUrl(h.secondaryUrl, DEFAULT_CONFIG.hero.secondaryUrl)
    },
    features: {
      enableComments: f.enableComments !== false,
      enableLikes: f.enableLikes !== false,
      enableSharing: f.enableSharing !== false,
      enableLiveChat: f.enableLiveChat !== false,
      enableNominations: f.enableNominations !== false,
      maintenanceMode: f.maintenanceMode === true,
      maintenanceMessage: cleanText(f.maintenanceMessage, 240) || DEFAULT_CONFIG.features.maintenanceMessage
    }
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "PUT" && req.method !== "PATCH" && req.method !== "GET") {
    res.setHeader("Allow", "GET, PUT, PATCH");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const sb = supabaseAdmin();
    if (req.method === "GET") {
      const { data, error } = await sb
        .from("spotlight_settings")
        .select("setting_value, updated_at")
        .eq("setting_key", "site_config")
        .maybeSingle();
      if (error) throw error;
      return res.status(200).json({
        config: sanitizeConfig(data && data.setting_value),
        updated_at: data && data.updated_at || null
      });
    }
    const clean = sanitizeConfig(req.body && req.body.config ? req.body.config : req.body);
    const now = new Date().toISOString();
    const { data, error } = await sb
      .from("spotlight_settings")
      .upsert(
        { setting_key: "site_config", setting_value: clean, updated_at: now },
        { onConflict: "setting_key" }
      )
      .select("setting_value, updated_at")
      .single();
    if (error) throw error;
    return res.status(200).json({
      ok: true,
      config: sanitizeConfig(data.setting_value),
      updated_at: data.updated_at || now
    });
  } catch (err) {
    console.error("[api/admin/site-config]", err && err.message ? err.message : err);
    return res.status(500).json({ error: "Could not save site settings. Verify database access and migrations." });
  }
};
