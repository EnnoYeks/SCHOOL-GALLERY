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

const netlifyHeaders = fs.readFileSync("_headers", "utf8");
for (const header of config.headers[0].headers) {
  assert.ok(
    netlifyHeaders.includes(header.key + ": " + header.value),
    "Netlify must apply the same security header: " + header.key
  );
}
for (const header of [
  "X-Content-Type-Options: nosniff",
  "Referrer-Policy: strict-origin-when-cross-origin",
  "X-Frame-Options: SAMEORIGIN",
  "Content-Security-Policy:"
]) {
  assert.ok(netlifyHeaders.includes(header), "Netlify security header missing: " + header);
}

const netlifyRedirects = fs.readFileSync("_redirects", "utf8")
  .split(/\r?\n/)
  .filter(Boolean)
  .map(line => line.trim().split(/\s+/));
for (const rule of config.redirects || []) {
  assert.ok(
    netlifyRedirects.some(parts =>
      parts[0] === rule.source &&
      parts[1] === rule.destination &&
      parts[2] === (rule.permanent ? "301" : "302")
    ),
    "Netlify is missing Vercel redirect: " + rule.source
  );
}
for (const rule of (config.rewrites || []).filter(rule =>
  ["/vibe", "/vibe.html", "/clips", "/clips.html", "/shorts", "/shorts.html", "/studio", "/studio.html", "/contat", "/contat.html"].includes(rule.source)
)) {
  assert.ok(
    netlifyRedirects.some(parts => parts[0] === rule.source && parts[1] === rule.destination && parts[2] === "200"),
    "Netlify is missing Vercel rewrite alias: " + rule.source
  );
}

console.log("Vercel and Netlify static output, headers, and route parity checks passed.");
