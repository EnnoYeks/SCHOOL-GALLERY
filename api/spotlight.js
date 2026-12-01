const { firebaseAuth } = require("./_auth");
const { supabaseAdmin } = require("./_supabase");

const CATEGORIES = new Set(["academics", "sports", "arts", "leadership", "community", "events"]);
const clean = (value, max) => String(value ?? "").trim().slice(0, max);

module.exports = async function handler(req, res) {
  try {
    const sb = supabaseAdmin();
    if (req.method === "GET") {
      const [hall, settings] = await Promise.all([
        sb.from("spotlight_hall_of_fame").select("id,name,title,category,portrait_url,editorial,achievement,position").eq("published", true).order("position", { ascending: true }).order("updated_at", { ascending: false }).limit(60),
        sb.from("spotlight_settings").select("setting_value").eq("setting_key", "anniversary").maybeSingle()
      ]);
      if (hall.error) throw hall.error;
      if (settings.error) throw settings.error;
      return res.status(200).json({ hall: hall.data || [], anniversary: settings.data?.setting_value || null });
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).end();
    }
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
    if (!token) return res.status(401).json({ error: "Sign in to nominate." });
    let user;
    try {
      user = await firebaseAuth().verifyIdToken(token, true);
    } catch (_) {
      return res.status(401).json({ error: "Your sign-in could not be verified." });
    }
    if (!user.uid || user.email_verified !== true || user.firebase?.sign_in_provider === "anonymous") {
      return res.status(403).json({ error: "Verified sign-in required." });
    }
    const body = req.body || {};
    const nominee_name = clean(body.nominee_name, 80);
    const category = clean(body.category, 24).toLowerCase();
    const achievement = clean(body.achievement, 500);
    if (!nominee_name || achievement.length < 5 || !CATEGORIES.has(category)) {
      return res.status(400).json({ error: "Provide a name, category, and at least five characters of detail." });
    }
    const { data, error } = await sb.from("spotlight_nominations")
      .insert({ nominee_name, category, achievement, nominated_by: user.uid })
      .select("id,created_at,status").single();
    if (error) throw error;
    return res.status(201).json(data);
  } catch (_) {
    return res.status(500).json({ error: "Spotlight is temporarily unavailable. Please try again." });
  }
};
