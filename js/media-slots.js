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

function safeMediaSource(value) {
  const raw = String(value || "");
  return /^https?:\/\//i.test(raw) ? raw : "";
}

function cleanTitle(value) {
  const title = String(value || "").trim();
  return /^(campus moment|hshs moment|campus photo|campus video)$/i.test(title) ? "" : title;
}

function renderHomeHero(container, items) {
  const photos = items.filter(item => safeMediaSource(item.poster || (item.video ? "" : item.src)));
  container.innerHTML = "";
  container.hidden = !photos.length;
  if (!photos.length) return 0;
  const duration = Math.max(1, photos.length) * 4.5;
  photos.slice(0, 6).forEach((item, index) => {
    const span = document.createElement("span");
    span.className = "is-campus";
    span.style.backgroundImage = "none";
    span.style.animationDuration = duration + "s";
    span.style.animationDelay = (index * 4.5) + "s";
    span.style.animationPlayState = document.hidden ? "paused" : "running";
    const img = document.createElement("img");
    img.src = safeMediaSource(item.poster || item.src);
    if (item.srcSet) img.srcset = item.srcSet;
    img.sizes = "100vw";
    img.alt = "";
    img.loading = index === 0 ? "eager" : "lazy";
    img.decoding = "async";
    if (index === 0) img.fetchPriority = "high";
    img.addEventListener("error", () => {
      span.hidden = true;
      if (![...container.children].some(node => !node.hidden)) container.hidden = true;
    }, { once: true });
    span.appendChild(img);
    container.appendChild(span);
  });
  if (!window.__hshsHeroVisibilityBound) {
    window.__hshsHeroVisibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      document.querySelectorAll(".vibe-hero-photos span").forEach(span => {
        span.style.animationPlayState = document.hidden ? "paused" : "running";
      });
    });
  }
  return photos.length;
}

function renderHomeFeatured(container, slot, items) {
  const cards = items.filter(item => safeMediaSource(item.video ? item.poster : item.src));
  container.innerHTML = "";
  if (!cards.length) {
    container.hidden = true;
    const section = container.closest("[data-media-slot-section]");
    if (section) section.hidden = true;
    return 0;
  }
  container.hidden = false;
  const section = container.closest("[data-media-slot-section]");
  if (section) section.hidden = false;
  cards.slice(0, Number(slot.max_items) || 6).forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "home-feature-card is-alive";
    const media = document.createElement("div");
    media.className = "home-feature-media";
    media.setAttribute("role", "img");
    media.setAttribute("aria-label", item.caption || "HSHS World media");
    const img = document.createElement("img");
    img.src = safeMediaSource(item.video ? item.poster : item.src);
    if (item.srcSet) img.srcset = item.srcSet;
    img.sizes = "(max-width: 640px) 72vw, 220px";
    img.alt = item.caption || "HSHS World media";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
    media.appendChild(img);
    card.appendChild(media);
    if (item.caption) {
      const caption = document.createElement("p");
      caption.className = "home-feature-caption";
      caption.textContent = item.caption;
      card.appendChild(caption);
    }
    container.appendChild(card);
  });
  return cards.length;
}

function renderHomeTrend(container, item, rank) {
  if (!container || !item) return;
  const row = document.createElement("a");
  row.className = "home-trend-item";
  row.href = safeLink(item.href) || "/gallery/";
  const rankEl = document.createElement("span");
  rankEl.className = "home-trend-rank";
  rankEl.textContent = String(rank).padStart(2, "0");
  const body = document.createElement("span");
  const strong = document.createElement("strong");
  strong.textContent = cleanTitle(item.title || item.caption) || "Campus moment";
  const small = document.createElement("small");
  small.textContent = item.subtitle || item.author || "HSHS World";
  body.appendChild(strong);
  body.appendChild(small);
  const icon = document.createElement("i");
  icon.className = "fas fa-chevron-right";
  row.appendChild(rankEl);
  row.appendChild(body);
  row.appendChild(icon);
  container.appendChild(row);
}

function itemShape(item) {
  return {
    id: item.id,
    src: item.src,
    poster: item.poster,
    video: !!item.video,
    caption: item.caption,
    title: item.title,
    author: item.author,
    href: item.href,
    srcSet: item.srcSet,
    alt: item.alt || item.caption || ""
  };
}

export function renderSlot(key, container, suppliedSlot, options = {}) {
  if (!container) return 0;
  container.removeAttribute("aria-busy");
  const slot = suppliedSlot || { key, items: [] };
  const items = (slot.items || []).map(itemShape);
  if (typeof options.renderer === "function") {
    return options.renderer(slot, items) || 0;
  }
  if (key === "home_hero") return renderHomeHero(container, items);
  if (key === "home_featured") return renderHomeFeatured(container, slot, items);
  container.innerHTML = "";
  if (!items.length) {
    hideIfEmpty(container, options.preview);
    return 0;
  }
  container.hidden = false;
  const fragment = document.createDocumentFragment();
  items.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "hshs-slot-card";
    if (item.video) {
      const video = document.createElement("video");
      video.src = safeMediaSource(item.src);
      if (item.poster) video.poster = safeMediaSource(item.poster);
      video.controls = true;
      video.playsInline = true;
      card.appendChild(video);
    } else {
      const img = document.createElement("img");
      img.src = safeMediaSource(item.src);
      if (item.srcSet) img.srcset = item.srcSet;
      img.alt = item.alt || "";
      img.loading = key === "home_hero" && index === 0 ? "eager" : "lazy";
      card.appendChild(img);
    }
    fragment.appendChild(card);
  });
  container.appendChild(fragment);
  return items.length;
}

function hideIfEmpty(container, preview) {
  const visible = [...container.children].some(child => !child.hidden);
  if (visible) return;
  if (preview) {
    const empty = document.createElement("div");
    empty.className = "hshs-slot-empty";
    empty.textContent = "No media could be loaded";
    container.appendChild(empty);
  } else {
    container.hidden = true;
    const section = container.closest("[data-media-slot-section]");
    if (section) section.hidden = true;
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

export async function loadSlots(keys, containers, options = {}) {
  const unique = [...new Set((keys || []).filter(Boolean))];
  Object.entries(containers || {}).forEach(([key, container]) => {
    if (!container) return;
    const count = options.skeletonCount || 3;
    container.setAttribute("aria-busy", "true");

    if (key === "home_hero" && container.classList.contains("vibe-hero-photos")) {
      container.querySelectorAll("span").forEach(span => span.classList.add("is-slot-loading"));
      return;
    }

    if (key === "gallery_feed" || container.id === "galleryFeed" || container.classList.contains("gallery-feed")) {
      showGalleryFeedSkeleton(container, options.skeletonCount || 4);
      return;
    }

    if (key === "photos_grid" || container.id === "photosGrid" || container.classList.contains("photos-grid")) {
      showPhotosSkeleton(container, options.skeletonCount || 6);
      return;
    }

    if (typeof (options.renderers && options.renderers[key]) === "function") {
      if (!container.children.length) {
        showSkeleton(container, container.dataset.mediaSlotLayout || "grid", count);
      }
      return;
    }

    if (container.children.length) return;
    showSkeleton(container, container.dataset.mediaSlotLayout || "grid", count);
  });
  if (!unique.length) return {};
  const url = PUBLIC_API + "?keys=" + encodeURIComponent(unique.join(","));
  const response = await fetch(url, { cache: options.noStore ? "no-store" : "default" });
  if (!response.ok) throw new Error("Media slots could not be loaded (" + response.status + ")");
  const payload = await response.json();
  const byKey = new Map((payload.slots || []).map(slot => [slot.key, slot]));
  Object.entries(containers || {}).forEach(([key, container]) => renderSlot(key, container, byKey.get(key) || null, {
    renderer: options.renderers && options.renderers[key]
  }));
  return Object.fromEntries(byKey);
}

if (typeof window !== "undefined") {
  window.HshsMediaSlots = { renderSlot, loadSlots, showSkeleton };
}
