// Thin wrapper for admin Worker routes. Gets Firebase ID token and calls /admin/*.
// No secrets in the client. Base from CONFIG.r2.signUrl.

import { auth, CONFIG } from "./config.js";

const BASE = (CONFIG.r2.signUrl || "").replace(/\/sign\/?$/i, "").replace(/\/$/, "");

async function getToken() {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error("Not signed in");
  return await user.getIdToken();
}

async function call(method, path, body, isJson = true) {
  const token = await getToken();
  const opts = {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(isJson && body ? { "Content-Type": "application/json" } : {})
    }
  };
  if (body) opts.body = isJson ? JSON.stringify(body) : body;
  let res;
  try {
    res = await fetch(BASE + path, opts);
  } catch (networkErr) {
    const err = new Error((networkErr && networkErr.message) || "Failed to reach admin Worker");
    err.status = 0;
    throw err;
  }
  if (!res.ok) {
    let msg = res.statusText || ("HTTP " + res.status);
    try { const j = await res.json(); msg = j.error || j.message || msg; } catch (e) {}
    if (res.status === 401) msg = msg || "Unauthorized";
    if (res.status === 403) msg = msg || "Forbidden";
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  try { return await res.json(); } catch (e) { return null; }
}

export const adminApi = {
  async me() { return call("GET", "/admin/me"); },
  async getHomeHero() { return call("GET", "/admin/home-hero"); },
  async saveHomeHero(slides) { return call("PUT", "/admin/home-hero", { slides }); },
  async intelligenceOverview() { return call("GET", "/admin/intelligence/overview"); },
  async runIntelligence(type) { return call("POST", "/admin/intelligence/run", { type }); },
  async askIntelligence(question) { return call("POST", "/admin/intelligence/ask", { question }); },
  async draftIntelligence(brief) { return call("POST", "/admin/intelligence/draft", { brief }); },
  async intelligenceReports() { return call("GET", "/admin/intelligence/reports"); },
  async listReports() { return call("GET", "/admin/reports"); },
  async updateReport(id, status) { return call("PATCH", "/admin/reports/" + encodeURIComponent(id), { status }); },
  async listPosts() { return call("GET", "/admin/posts"); },
  async createPost(data) { return call("POST", "/admin/posts", data); },
  async updatePost(id, data) { return call("PATCH", "/admin/posts/" + encodeURIComponent(id), data); },
  async deletePost(id) { return call("DELETE", "/admin/posts/" + encodeURIComponent(id)); },
  /** Unified content: target = posts | photos | videos */
  async createContent(data) { return call("POST", "/admin/content", data); },
  async updateContent(target, id, data) {
    return call("PATCH", "/admin/content/" + encodeURIComponent(target) + "/" + encodeURIComponent(id), data);
  },
  async deleteContent(target, id) {
    return call("DELETE", "/admin/content/" + encodeURIComponent(target) + "/" + encodeURIComponent(id));
  },
  async feature(id, featured, col = "posts") { return call("POST", "/admin/feature", { id, featured, col }); },
  async createEvent(data) { return call("POST", "/admin/events", data); },
  async updateEvent(id, data) { return call("PATCH", "/admin/events/" + encodeURIComponent(id), data); },
  async deleteEvent(id) { return call("DELETE", "/admin/events/" + encodeURIComponent(id)); },
};

window.adminApi = adminApi;
