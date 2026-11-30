const { requireAdmin, firebaseAuth } = require("../_auth");
const { supabaseAdmin } = require("../_supabase");

const CATEGORIES = new Set(["academics", "sports", "arts", "leadership", "community", "events"]);
const clean = (v, n = 500) => String(v ?? "").trim().slice(0, n);
const validCategory = (v) => CATEGORIES.has(String(v || "").toLowerCase());
const record = (d) => ({
  name: clean(d.name, 80),
  title: clean(d.title, 100),
  category: validCategory(d.category) ? String(d.category).toLowerCase() : "community",
  portrait_url: clean(d.portrait_url, 500),
  editorial: clean(d.editorial, 500),
  achievement: clean(d.achievement, 1000),
  published: d.published === true,
  position: Number.isFinite(Number(d.position)) ? Number(d.position) : 0
});

module.exports = async function handler(req, res) {
  if (req.method === "POST") {
    const token = String(req.headers.authorization || "").match(/^Bearer\\s+(.+)$/i)?.[1]?.trim();
    if (!token) return res.status(401).json({ error: "Sign in to nominate." });
    let user;
    try {
      user = await firebaseAuth().verifyIdToken(token, true);
    } catch (_) {
      return res.status(401).json({ error: "Invalid sign-in." });
    }
    if (!user.uid || user.email_verified !== true || user.firebase?.sign_in_provider === "anonymous") {
      return res.status(403).json({ error: "Verified sign-in required." });
    }
    const d = req.body || {};
    const category = String(d.category || "").toLowerCase();
    const nominee_name = clean(d.nominee_name, 80);
    const achievement = clean(d.achievement, 500);
    if (!nominee_name || achievement.length < 5 || !CATEGORIES.has(category)) {
      return res.status(400).json({ error: "Provide a name, category, and nomination details." });
    }
    try {
      const { data, error } = await supabaseAdmin().from("spotlight_nominations")
        .insert({ nominee_name, category, achievement, nominated_by: user.uid })
        .select("id,created_at,status").single();
      if (error) throw error;
      return res.status(201).json(data);
    } catch (_) {
      return res.status(500).json({ error: "Could not save nomination." });
    }
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const sb = supabaseAdmin();
  try {
    if (req.method === "GET") {
      const [nominations, hall] = await Promise.all([
        sb.from("spotlight_nominations").select("*").order("created_at", { ascending: false }).limit(200),
        sb.from("spotlight_hall_of_fame").select("*").order("position", { ascending: true }).order("updated_at", { ascending: false })
      ]);
      if (nominations.error) throw nominations.error;
      if (hall.error) throw hall.error;
      return res.status(200).json({ nominations: nominations.data || [], hall: hall.data || [] });
    }
    if (req.method === "PATCH") {
      const id = clean(req.body?.id, 64);
      const status = clean(req.body?.status, 16);
      if (!id || !["pending", "approved", "rejected"].includes(status)) return res.status(400).json({ error: "Invalid nomination update." });
      const { data, error } = await sb.from("spotlight_nominations").update({ status }).eq("id", id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === "PUT") {
      const d = req.body || {};
      const values = record(d);
      if (!values.name || !values.title) return res.status(400).json({ error: "Name and title are required." });
      if (d.id) {
        const { data, error } = await sb.from("spotlight_hall_of_fame").update({ ...values, updated_at: new Date().toISOString() }).eq("id", clean(d.id, 64)).select().single();
        if (error) throw error;
        return res.status(200).json(data);
      }
      const { data, error } = await sb.from("spotlight_hall_of_fame").insert(values).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === "DELETE") {
      const id = clean(req.query?.id, 64);
      if (!id) return res.status(400).json({ error: "Missing record id." });
      const { error } = await sb.from("spotlight_hall_of_fame").delete().eq("id", id);
      if (error) throw error;
      return res.status(204).end();
    }
    res.setHeader("Allow", "GET, POST, PATCH, PUT, DELETE");
    return res.status(405).end();
  } catch (_) {
    return res.status(500).json({ error: "Spotlight admin request failed." });
  }
};
