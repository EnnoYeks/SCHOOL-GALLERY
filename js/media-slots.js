/**
 * Media slots — load core from last known-good commit, then ensure
 * gallery/photos skeletons show while data is fetching.
 */
const CORE_URL =
  "https://cdn.jsdelivr.net/gh/EnnoYeks/SCHOOL-GALLERY@300f6cc6/js/media-slots.js";

const core = await import(CORE_URL);

function showGalleryFeedSkeleton(container, count) {
  if (!container) return;
  container.hidden = false;
  container.setAttribute("aria-busy", "true");
  const total = Math.max(2, Math.min(6, Number(count) || 4));
  if (container.querySelectorAll(".gallery-skel").length >= 2) return;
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

function preloadSkeletons(containers, options) {
  Object.entries(containers || {}).forEach(([key, container]) => {
    if (!container) return;
    container.setAttribute("aria-busy", "true");
    if (key === "gallery_feed" || container.id === "galleryFeed" || container.classList.contains("gallery-feed")) {
      showGalleryFeedSkeleton(container, options.skeletonCount || 4);
      return;
    }
    if (key === "photos_grid" || container.id === "photosGrid" || container.classList.contains("photos-grid")) {
      showPhotosSkeleton(container, options.skeletonCount || 6);
      return;
    }
    // Keep template skeletons; if empty, use core showSkeleton
    if (!container.children.length && typeof core.showSkeleton === "function") {
      core.showSkeleton(container, container.dataset.mediaSlotLayout || "grid", options.skeletonCount || 3);
    }
  });
}

export function renderSlot(key, container, suppliedSlot, options) {
  return core.renderSlot(key, container, suppliedSlot, options);
}

export async function loadSlots(keys, containers, options = {}) {
  preloadSkeletons(containers, options);
  return core.loadSlots(keys, containers, options);
}

if (typeof window !== "undefined") {
  window.HshsMediaSlots = {
    renderSlot,
    loadSlots,
    showSkeleton: core.showSkeleton
  };
}
