const PUBLIC_API = "/api/slots";

function safeLink(value) {
  try {
    const u = String(value || "").trim();
    if (!u) return "";
    if (/^(blob:|data:)/i.test(u)) return "";
    if (/^https?:\/\//i.test(u) || u.startsWith("/")) return u;
    return "";
  } catch (_) {
    return "";
  }
}

function showSkeleton(container, count) {
  if (!container) return;
  const n = Math.max(1, Math.min(12, count || 4));
  container.hidden = false;
  container.setAttribute("aria-busy", "true");
  const layout = container.getAttribute("data-media-slot-layout") || "grid";
  if (layout === "strip") {
    container.innerHTML = Array.from({ length: n }, () =>
      `<div class="hshs-slot-skeleton" style="min-width:160px;aspect-ratio:16/9"></div>`
    ).join("");
    return;
  }
  container.innerHTML = Array.from({ length: n }, () =>
    `<div class="hshs-slot-skeleton" style="aspect-ratio:var(--hshs-slot-aspect,16/9)"></div>`
  ).join("");
}

function showGalleryFeedSkeleton(container, count) {
  showSkeleton(container, count);
}

function itemShape(item) {
  const media = item.media || item;
  const isVideo = item.mediaType === "video" || media.mediaType === "video" || !!item.videoUrl || !!media.videoUrl;
  const width = Number(media.width ?? item.width);
  const height = Number(media.height ?? item.height);
  const duration = Number(item.duration ?? media.duration ?? item.durationSeconds ?? media.duration_seconds);
  return {
    id: item.id || media.id,
    table: item.table || media.table || (isVideo ? "videos" : "photos"),
    title: item.title || media.title || "",
    caption: item.caption || media.caption || "",
    description: item.description || media.description || "",
    author: item.author || media.author || "",
    authorId: item.authorId || media.authorId || "",
    authorAvatar: item.authorAvatar || media.authorAvatar || item.author_avatar || media.author_avatar || "",
    category: item.category || media.category || "",
    mediaType: isVideo ? "video" : "photo",
    video: isVideo,
    src: safeLink(item.src || media.src || item.image || media.image || ""),
    srcSet: item.srcSet || media.srcSet || "",
    poster: safeLink(item.poster || media.poster || item.thumbnailUrl || media.thumbnailUrl || ""),
    videoUrl: safeLink(item.videoUrl || media.videoUrl || ""),
    likes: Number(item.likes ?? media.likes ?? 0) || 0,
    views: Number(item.views ?? media.views ?? 0) || 0,
    comments: Number(item.comments ?? media.comments ?? 0) || 0,
    createdAt: item.createdAt || media.createdAt || null,
    focalX: item.focalX ?? media.focalX ?? 0.5,
    focalY: item.focalY ?? media.focalY ?? 0.5,
    width: Number.isFinite(width) && width > 0 ? width : null,
    height: Number.isFinite(height) && height > 0 ? height : null,
    duration: Number.isFinite(duration) && duration > 0 ? duration : null
  };
}

async function fetchSlots(keys) {
  const qs = Array.isArray(keys) && keys.length ? "?keys=" + encodeURIComponent(keys.join(",")) : "";
  const res = await fetch(PUBLIC_API + qs, { credentials: "same-origin" });
  if (!res.ok) throw new Error("slots " + res.status);
  const data = await res.json();
  return data.slots || [];
}

function renderSlot(slot, container, options) {
  if (!container) return 0;
  const items = (slot.items || []).map(itemShape).filter(item => item.src || item.poster);
  const renderer = options && options.renderers && options.renderers[slot.key];
  if (typeof renderer === "function") {
    const n = renderer(slot, items);
    container.removeAttribute("aria-busy");
    return typeof n === "number" ? n : items.length;
  }
  container.removeAttribute("aria-busy");
  if (!items.length) {
    container.innerHTML = `<div class="hshs-slot-empty">Nothing here yet</div>`;
    return 0;
  }
  const aspect = slot.aspectRatio || "16/9";
  container.style.setProperty("--hshs-slot-aspect", aspect);
  container.innerHTML = items.map(item => {
    const href = item.videoUrl || item.src || "#";
    const media = item.poster || item.src;
    return `<a class="hshs-slot-card" href="${href}">
      <div class="hshs-slot-card__media">${media ? `<img src="${media}" alt="" loading="lazy">` : ""}</div>
      ${item.title || item.caption ? `<div class="hshs-slot-card__caption">${item.title || item.caption}</div>` : ""}
    </a>`;
  }).join("");
  return items.length;
}

async function loadSlots(keys, map, options) {
  const list = await fetchSlots(keys);
  let total = 0;
  list.forEach(slot => {
    const el = map && map[slot.key];
    if (el) total += renderSlot(slot, el, options || {});
  });
  return total;
}

if (typeof window !== "undefined") {
  window.HshsMediaSlots = { renderSlot, loadSlots, showSkeleton };
}

export { renderSlot, loadSlots, showSkeleton, showGalleryFeedSkeleton, itemShape };
