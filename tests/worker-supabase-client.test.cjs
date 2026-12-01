const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("worker/hshs-r2-sign.js", "utf8");
const start = source.indexOf("function supabaseClient(env) {");
const end = source.indexOf("\n\nfunction contentPayload", start);
assert.ok(start >= 0 && end > start, "Worker Supabase client helper must exist");

const requests = [];
const mockFetch = async (input, init = {}) => {
  requests.push({ url: new URL(input), init });
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => [{ id: "row-1" }]
  };
};
const loadClient = new Function("fetch", "URL", source.slice(start, end) + "\nreturn supabaseClient;");
const supabaseClient = loadClient(mockFetch, URL);
const db = supabaseClient({
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-only"
});

(async () => {
  await db.from("posts").select("id,title")
    .eq("id", "post-1").eq("is_official", true)
    .order("created_at", { ascending: false }).limit(100);
  assert.equal(requests[0].url.searchParams.get("id"), "eq.post-1");
  assert.equal(requests[0].url.searchParams.get("is_official"), "eq.true");
  assert.equal(requests[0].url.searchParams.get("limit"), "100");

  await db.from("posts").update({ title: "Updated" })
    .eq("id", "post-1").eq("is_official", true).select("*").single();
  assert.equal(requests[1].url.searchParams.get("id"), "eq.post-1");
  assert.equal(requests[1].url.searchParams.get("is_official"), "eq.true");

  await db.from("content_reports").update({ status: "actioned" })
    .eq("id", "report-1").eq("status", "open").select("*").maybeSingle();
  assert.equal(requests[2].url.searchParams.get("id"), "eq.report-1");
  assert.equal(requests[2].url.searchParams.get("status"), "eq.open");

  await db.from("posts").delete().eq("id", "post-1").eq("is_official", true);
  assert.equal(requests[3].url.searchParams.get("id"), "eq.post-1");
  assert.equal(requests[3].url.searchParams.get("is_official"), "eq.true");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
