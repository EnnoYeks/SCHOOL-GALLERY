const { requireAdmin } = require("../_auth");
const { supabaseAdmin } = require("../_supabase");

const CATEGORIES = new Set(["academics", "sports", "arts", "leadership", "community", "events"]);
const clean = (v, n = 500) => String(v ?? "").trim().slice(0, n);
const isValidDateOnly = (value) => {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const safePortrait = (value) => {
  const url = clean(value, 500);
  if (!url) return "";
  if (/^https:\/\/pub-cf880c90c5ff4ca697baac59284a6024\.r2\.dev\/[\w./-]+$/i.test(url) && !url.includes("..")) return url;
  if (/^\/assets\/[\w./-]+$/i.test(url) && !url.includes("..")) return url;
  return "";
};
const record = (d) => ({
  name: clean(d.name, 80),
  title: clean(d.title, 100),
  category: CATEGORIES.has(String(d.category || "").toLowerCase()) ? String(d.category).toLowerCase() : "community",
  portrait_url: safePortrait(d.portrait_url),
  editorial: clean(d.editorial, 500),
  achievement: clean(d.achievement, 1000),
  published: d.published === true,
  position: Number.isFinite(Number(d.position)) ? Math.max(0, Math.min(9999, Number(d.position))) : 0
});

module.exports = async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const sb = supabaseAdmin();
    if (req.method === "GET") {
      const [nominations, hall, settings] = await Promise.all([
        sb.from("spotlight_nominations").select("*").order("created_at", { ascending: false }).limit(200),
        sb.from("spotlight_hall_of_fame").select("*").order("position", { ascending: true }).order("updated_at", { ascending: false }),
        sb.from("spotlight_settings").select("setting_value").eq("setting_key", "anniversary").maybeSingle()
      ]);
      if (nominations.error) throw nominations.error;
      if (hall.error) throw hall.error;
      if (settings.error) throw settings.error;
      return res.status(200).json({ nominations: nominations.data || [], hall: hall.data || [], anniversary: settings.data?.setting_value || {} });
    }
    if (req.method === "PATCH") {
      if (req.body?.type === "anniversary") {
        const title = clean(req.body.title, 100);
        const description = clean(req.body.description, 300);
        const date = clean(req.body.date, 10);
        if (!isValidDateOnly(date) || !title) return res.status(400).json({ error: "A title and valid anniversary date are required." });
        const value = { title, description, date, enabled: req.body.enabled === true };
        const { data, error } = await sb.from("spotlight_settings").upsert({ setting_key: "anniversary", setting_value: value, updated_at: new Date().toISOString() }, { onConflict: "setting_key" }).select("setting_value").single();
        if (error) throw error;
        return res.status(200).json(data.setting_value);
      }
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
      if (d.portrait_url && !values.portrait_url) return res.status(400).json({ error: "Portrait must be an approved R2 or local asset URL." });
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
    res.setHeader("Allow", "GET, PATCH, PUT, DELETE");
    return res.status(405).end();
  } catch (_) {
    return res.status(500).json({ error: "Spotlight admin request failed." });
  }
};
