---
name: performance
description: >
  Keep web UI fast on real phones. Use when building pages, galleries, lists,
  images, fonts, or data fetching, and whenever the user says performance,
  slow, lag, bundle, Core Web Vitals, LCP, INP, or CLS.
metadata:
  short-description: "Core Web Vitals: LCP, INP, CLS, images, bundles"
user-invocable: false
---

# Performance

Judge speed on a phone, not a desktop trace you imagined.

- **LCP.** The first screen's image or text is not blocked by a late font or a client fetch. Give images width and height. Priority only on the hero. Lazy-load the rest.
- **CLS.** Reserve space for images, ads, and late text. Do not inject a banner above content after load.
- **INP.** Handlers stay short. No work on every keystroke; debounce search. Do not fetch on each render.
- Routes and heavy viewers are split. Do not import a chart or video library on a page that does not use it.
- Fonts: one or two families, `font-display: swap`, subset if a file is large.
- Lists over a few hundred rows need a window. Do not virtualize a list of ten.
- Cache data you already fetched. Do not reload a whole page to update one card.
- Memoize only after a repeat render shows up. A `useMemo` on a cheap value is noise.

Prefer a platform feature (native image decoding, content-visibility) over a new dependency.
