#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();
let failed = false;
const fail = (message) => {
  console.error("[HSHS build] " + message);
  failed = true;
};
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

const config = readJson("vercel.json");
if (config.outputDirectory !== ".") {
  fail('vercel.json must publish the repository root (outputDirectory: ".").');
}
if (!fs.existsSync(path.join(root, "index.html"))) {
  fail("Missing homepage index.html.");
}

const routes = [
  "/about", "/admin", "/admin/media", "/buzz", "/chat", "/contact",
  "/create-post", "/edit-profile", "/events", "/gallery", "/login",
  "/memories", "/more", "/notifications", "/photos", "/polls",
  "/profile", "/saved", "/search", "/settings", "/spotlight",
  "/trending", "/upload", "/videos"
];
const rewrites = new Map();
for (const rule of config.rewrites || []) {
  if (rewrites.has(rule.source)) fail("Duplicate rewrite for " + rule.source);
  rewrites.set(rule.source, rule.destination);
}
for (const route of routes) {
  const expected = route + "/index.html";
  if (rewrites.get(route) !== expected) {
    fail("Missing clean-route rewrite: " + route + " -> " + expected);
  }
  if (!fs.existsSync(path.join(root, expected.slice(1)))) {
    fail("Clean-route target does not exist: " + expected);
  }
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
function metaValue(attribute, key) {
  const marker = attribute.toLowerCase() + '="' + key.toLowerCase() + '"';
  const tag = metaTags.find((item) => item.toLowerCase().includes(marker));
  if (!tag) return "";
  const contentMarker = 'content="';
  const start = tag.toLowerCase().indexOf(contentMarker);
  if (start < 0) return "";
  const valueStart = start + contentMarker.length;
  const end = tag.indexOf('"', valueStart);
  return end < 0 ? "" : tag.slice(valueStart, end).trim();
}
const ogImage = metaValue("property", "og:image");
const twitterImage = metaValue("name", "twitter:image");
if (!ogImage.startsWith("https://")) fail("Missing absolute HTTPS og:image metadata.");
if (twitterImage !== ogImage) fail("twitter:image must match og:image.");
if (metaValue("property", "og:image:type") !== "image/jpeg") fail("og:image:type must match the uploaded JPEG.");
if (metaValue("name", "twitter:card") !== "summary_large_image") fail("twitter:card must use summary_large_image.");
if (!metaValue("property", "og:title")) fail("Missing og:title.");
if (!metaValue("property", "og:description")) fail("Missing og:description.");

if (failed) process.exit(1);
console.log("[HSHS build] Static routes and social metadata verified.");
