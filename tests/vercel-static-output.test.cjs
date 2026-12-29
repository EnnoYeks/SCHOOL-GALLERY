const assert = require("node:assert/strict");
const fs = require("node:fs");

const config = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
assert.equal(config.outputDirectory, ".", "Vercel must publish the repository's static site root");
const rewrites = new Map((config.rewrites || []).map(rule => [rule.source, rule.destination]));
for (const route of [
  "/about", "/admin", "/admin/media", "/buzz", "/chat", "/contact",
  "/create-post", "/edit-profile", "/events", "/gallery", "/login",
  "/memories", "/more", "/notifications", "/photos", "/polls",
  "/profile", "/saved", "/search", "/settings", "/spotlight",
  "/trending", "/upload", "/videos"
]) {
  assert.equal(rewrites.get(route), route + "/index.html", route + " must resolve to its directory index");
}
assert.ok(fs.existsSync("index.html"), "the homepage entry point must exist");
console.log("Vercel static output and clean-route checks passed.");
