const PUBLIC_API = "/api/slots";

function safeLink(value) {
  try {
    const url = new URL(String(value || ""), window.location.origin);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch (_) { return ""; }
}

function showSkeleton(container, layout, count) {
  if (!container) return;
  container.hidden = false;
  container.setAttribute("aria-busy", "true");
  container.classList.add("hshs-media-slot");
  container.dataset.mediaSlotLayout = layout || "grid";
  container.innerHTML = "";
  const total = Math.max(1, Math.min(6, Number(count) || 3));
  for (let i = 0; i < total; i++) {
    const item = document.createElement("div");
    item.className = "hshs-slot-skeleton";
    container.appendChild(item);
  }
}

function showGalleryFeedSkeleton(container, count) {
  if (!container) return;
  container.hidden = false;
  container.setAttribute("aria-busy", "true");
  const total = Math.max(2, Math.min(6, Number(count) || 4));
  const existing = container.querySelectorAll(".gallery-skel");
  if (existing.length >= 2) return;
  container.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const article = document.createElement("article");
    article.className = "gallery-skel";
    article.setAttribute("aria-hidden", "true");
    article.innerHTML =
      '<span class="gallery-skel-author"><i></i><b></b></span>' +
      '<span class="gallery-skel-media"></span>' +
      '<span class="gallery-skel-acts"><i></i><i></i><i></i></span>';
    container.appendChild(article);
  }
}

function showPhotosSkeleton(container, count) {
  if (!container) return;
  container.hidden = false;
  container.setAttribute("aria-busy", "true");
  const total = Math.max(3, Math.min(9, Number(count) || 6));
  if (container.querySelectorAll(".loading-skeleton").length >= 3) return;
  container.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const el = document.createElement("div");
    el.className = "loading-skeleton";
    el.setAttribute("aria-hidden", "true");
    container.appendChild(el);
  }
}

function safeMediaSource(value) {
  const raw = String(value || "");
  return /^https?:\/\//i.test(raw) ? raw : "";
}

function cleanTitle(value) {
  const title = String(value || "").trim();
  return /^(campus moment|hshs moment|campus photo|campus video)$/i.test(title) ? "" : title;
}
