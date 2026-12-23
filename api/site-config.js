const { supabaseAdmin } = require("./_supabase");

const DEFAULT_CONFIG = {
  branding: {
    siteName: "HSHS World",
    schoolName: "HAWTHORNE SCRIBNER HIGH SCHOOL",
    motto: "Educate Engage Empower.",
    email: "info@hshs.ac.ug",
    phone: "+256 200 946933",
    address: "Bududa Kikholo",
    anniversaryDate: "2026-08-15",
    footerTagline: "The digital home for school moments, creativity, achievements and community."
  },
  theme: {
    palette: "amethyst",
    enableParticles: true
  },
  announcement: {
    enabled: false,
    text: "",
    ctaLabel: "",
    ctaUrl: "",
    tone: "info"
  },
  hero: {
    pill: "Welcome to",
    title: "HSHS WORLD",
    subtitle: "Your school. One world.\nPhotos, Vibe, Studio and memories.",
    description: "The HSHS home for school moments, achievements and community.",
    primaryLabel: "Explore Feed",
    primaryUrl: "/gallery/",
    secondaryLabel: "Learn More",
    secondaryUrl: "/about/"
  },
  features: {
    enableComments: true,
    enableLikes: true,
    enableSharing: true,
    enableLiveChat: true,
    enableNominations: true,
    maintenanceMode: false,
    maintenanceMessage: "We are making quick updates to HSHS World. Some features may be temporarily paused."
  }
};

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(200).json({ config: DEFAULT_CONFIG, source: "defaults" });
  }
  try {
    const sb = supabaseAdmin();
    const { data, error } = await sb
      .from("spotlight_settings")
      .select("setting_value, updated_at")
      .eq("setting_key", "site_config")
      .maybeSingle();
    if (error) throw error;
    const saved = data && data.setting_value && typeof data.setting_value === "object" ? data.setting_value : null;
    if (!saved) {
      return res.status(200).json({ config: DEFAULT_CONFIG, source: "defaults" });
    }
    return res.status(200).json({
      config: {
        branding: { ...DEFAULT_CONFIG.branding, ...(saved.branding || {}) },
        theme: { ...DEFAULT_CONFIG.theme, ...(saved.theme || {}) },
        announcement: { ...DEFAULT_CONFIG.announcement, ...(saved.announcement || {}) },
        hero: { ...DEFAULT_CONFIG.hero, ...(saved.hero || {}) },
        features: { ...DEFAULT_CONFIG.features, ...(saved.features || {}) }
      },
      updated_at: data.updated_at || null,
      source: "database"
    });
  } catch (err) {
    console.warn("[api/site-config]", err && err.message ? err.message : err);
    return res.status(200).json({ config: DEFAULT_CONFIG, source: "defaults" });
  }
};

module.exports.DEFAULT_CONFIG = DEFAULT_CONFIG;
