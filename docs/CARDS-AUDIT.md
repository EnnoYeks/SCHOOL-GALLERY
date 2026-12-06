# Cards Social Pass — Audit (Phase 0)

Branch: `design/cards-social-pass` (from `design/media-cards-premium` @ 3c8eec6)
Date: 2026-12-06

## a) Selector conflict table (summary)

| Selector | Primary owners | Conflicts / !important | Load order notes |
|---|---|---|---|
| `.photo-card` | hshs-media-cards.css | hshs-glass.css `!important` bg/radius/shadow; photos.css layout | glass loads before media-cards on photos |
| `.photo-image` | hshs-media-cards.css | photos.css object-fit | ok |
| `.photo-caption` | hshs-media-cards.css | hshs-glass shared caption list | glass overrides caption look |
| `.like-btn` | hshs-media-cards.css | hshs-glass 44px navy + gold `.liked` | glass wins liked color |
| `.photos-grid` | photos.css / campus | glass photos-grid like-btn scope | layout only in photos |
| `.vibe-feat` / `.vibe-row` | hshs-media-cards.css, vibe.css | radius 24 vs 20; play opacity:0 | videos page |
| `.home-feature-*` | hshs-media-cards, home*, glass | glass !important card chrome | home |
| `.media-stats` | hshs-media-cards.css | none | |
| `.hshs-slot-card` | hshs-media-cards.css | admin-media.css admin only | |
| `#masonryGrid` / `#videosContainer` / `#featuredVideo` | page HTML + JS | no CSS chrome conflicts | |

Likely culprits confirmed: **hshs-glass.css** (F8), vibe.css radius, home polish files for feature cards.

## b) `.vibe-feat` / `.vibe-row` scope

Used primarily on Videos. Also referenced in media-cards shared base. New video-only chrome kept unscoped (same visual language on any page that reuses the classes). No separate Vibe feed markup on this branch using those class names outside videos.

## c) Sprite + photo modal

Sprite (`js/core/icons.js`) includes: `i-heart`, `i-heart-fill`, `i-eye`, `i-message`, `i-play`, `i-pause`. Missing for error state: **`i-image-off`** (added in Phase 7).

Photo modal (`#photoModal`, `#modalImage`, `#modalTitle`, `#modalDescription`, `#modalClose`, `#photoReportBtn`): title + description + report. **No author row, no like button, no share button** in markup before Phase 5.

## d) Likes backend

- `api/slots.js` reads a **`likes`** table (`item_id`, `type`, `created_at`) for trending/most-liked aggregation only — not a per-user toggle API for photos.
- Photos today: **`increment_photo_likes` RPC** + **localStorage `hshs-liked-photos`**. One-way like; no unlike path.
- Phase 5 keeps RPC + optimistic UI; unlike remains unsupported.

## e) Schema

- Videos: `duration` column exists (`supabase-migration-media.sql`: `add column if not exists duration real`).
- Author display: rows carry `author` / `author_name` / `username` strings; `author_id` links to identity. Profile avatars live in app profile store (`photoURL` / `avatar`), not a dedicated public profiles join used by slots today.
- Phase 4 enrichAuthors is best-effort against a `profiles` table if present; failures leave items unchanged.

## f) CSP (`vercel.json`)

`img-src 'self' data: blob: https:` and `media-src 'self' data: blob: https:` — any HTTPS avatar host is allowed. **No CSP change required.**

## g) CLS measurement

No `FINAL-REPORT.md` / `cls-after3.json` found on this branch. Follow-up: reintroduce the measurement script under `tools/` if it lived only on another branch.

## Confirmed findings F1–F12

All listed findings verified against source on this branch:
- F1: `itemShape` drops width/height (CDN core @ 300f6cc6).
- F2: `dataSaver()` folds reduced-motion → empty poster → `enhanceCards` removes video.
- F3–F12: as specified in the prompt.

## Judgment calls

1. **Heart color**: `--card-like: #ff4d6d` (social standard) instead of gold.
2. **Tile text**: title + creator row only; views/comments move to modal.
3. **Palette file missing** on this branch: tokens use `var(--p-accent, …)` / `var(--p-bg-2, …)` fallbacks; no new palette file invented.
4. **media-slots core**: vendored from CDN commit into `js/media-slots-core.js` so width/height/duration/authorAvatar and featured markup can be fixed offline.
5. **Unlike**: not implemented (no toggle RPC).
