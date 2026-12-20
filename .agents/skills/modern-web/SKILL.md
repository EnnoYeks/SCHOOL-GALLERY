---
name: modern-web
description: >
  Crawl the live web before locking a technical or design choice, copy a
  current prototype from Google or another trending product org, and recommend
  more of what you found. Use on any non-trivial build or polish — libraries,
  browser APIs, CSS, UI patterns, architecture — and whenever the user says
  modern, latest, current, prototype, copy, like Google, trending, best
  practice, state of the art, what's new, or 2026.
  Triggers on "modern", "latest", "current", "prototype", "copy", "clone",
  "like Google", "trending", "Material", "Labs", "best practice", "what's new",
  "recommend", "crawl".
metadata:
  short-description: "Crawl the web, copy a Google-or-peer prototype, recommend more"
user-invocable: false
---

# Modern web (crawl, copy a prototype, recommend more)

Do not ship a technical or visual choice from memory when the live web can
tell you what is current. Training data goes stale. This skill is how you
check, copy a real prototype, then lean into what you find.

**Read `references/` before the crawl** (don't inline it all):
- `references/crawl.md` — queries, source ranking, what "modern" means.
- `references/prototypes.md` — how to copy a prototype from Google or a trending peer.
- `references/recommend.md` — how to recommend more of it without derailing the build.

Pinned by this workspace — **never crawl in order to replace these**: TanStack
Start, React 19, Tailwind v4, the `design-ui` / `auth` / `neon` / `xai-api`
contracts. Crawl for *how those are used today* and for everything else.
Copy the prototype **into** this stack. Do not switch stacks to match the
prototype's framework.

---

## When it is mandatory

Run the crawl **in the same turn**, before you lock the approach, when any of
these are true:

- You are about to build or restyle a UI surface (page, nav, feed, chat,
  gallery, sheet, dashboard, overlay).
- You are about to add a dependency that is not already in `package.json`.
- You are about to use a browser, CSS, or JS API that has moved in the last
  few years (popover, dialog, anchor positioning, view transitions, container
  queries, scroll-driven animation, and peers).
- You are implementing a known product pattern (chat, gallery, masonry, feed,
  auth UI, share cards, motion) where the usual snippet in memory may be dated.
- The user asks for modern, latest, current, a prototype, "like Google",
  trending, best practice, a recommendation, or "what's new".

**Skip** only for a local bug with an obvious cause, a copy tweak, or a choice
this workspace's other skills already pin. Skipping is not the default.

---

## 1. Crawl before you commit

Use `web_search`, then `browse_page` on the best hits. Snippets are not enough.

Minimum, every time this skill applies:

1. **Two or more distinct queries** — not one vague search. Use the patterns
   in `references/crawl.md`. One of them must look for a **prototype** (Google
   first, then a peer the results show is trending).
2. **Open at least one primary source** (official docs, release notes, MDN,
   spec, caniuse / web-platform status) **and** the prototype page or its
   code sample. A blog recap does not count as the only source.
3. **Prefer the last 18 months.** If the best page is older, say so and keep
   looking for a newer confirmation or a deprecation.
4. **Check the thing you were about to type.** Search its name plus
   `deprecated` / `superseded` / `baseline`. If it lost, do not use it.

If search fails or the results are thin: say you could not verify currency.
**Do not invent** a version, API shape, package name, or "latest" feature.
**Do not invent a prototype** and claim it came from Google.

---

## 2. Copy one prototype

When the surface is UI, copy one live prototype into the app. Full rules:
`references/prototypes.md`.

- **Google is the default first look.** Then copy whichever opened prototype
  actually fits this surface — Google or the trending peer.
- Copy structure and behavior: regions, component anatomy, specified motion,
  the interaction sequence. Rebuild it in React + Tailwind + this app's tokens.
- Do not copy their logo, name, wordmark, marketing art, or a pixel clone of a
  logged-in commercial app. Public prototype or design-system pattern only.
- If a public code sample exists, follow it. Do not approximate from memory.
- If no live prototype turns up, say so and ship the documented modern pattern
  instead.

APIs and libraries follow the same crawl: implement the current stable
approach, not the dated snippet you remember. Stable and widely available
beats a tweet from this week.

---

## 3. Recommend more of it

Finding one prototype is not the end. Name **more prototypes and sibling
techniques from that same crawl**. Full rules: `references/recommend.md`.

- Close the user-facing summary by naming the prototype you copied (title +
  URL) and **2–4 "Also current"** lines. Each extra line is another prototype
  or technique you actually opened, why it fits, and whether it is in this
  build or a next step.
- **Bias the list toward more of what the crawl just verified** — more
  prototypes in the same family, not an unrelated library roundup.
- **Build** the one copied prototype (it is the feature the user asked for).
  **Do not build** the extras unless the user asked, or the extra is a
  zero-cost part of the same feature.
- Never pad with generic advice. Every line must trace to a source you opened
  this turn.

---

## 4. Keep a source trail

Hold this in the turn (do not add a markdown file to the app unless asked):

- Prototype title, URL, and a date or version if the page has one
- What you copied (regions, motion, interaction) and what you refused to copy
- The dated alternative you rejected
- The extra recommendations and which source backs each

If two primary sources disagree, say so and follow the official one.

---

## Finish checklist

- Crawled this turn (`web_search` + `browse_page` on a primary source and, for UI, on a prototype), or an explicit skip from the list above.
- No invented versions, APIs, package names, or fake "Google" layouts.
- UI work copies one real prototype's structure and behavior into this stack, without their brand.
- User-facing close names that prototype and has 2–4 "Also current" lines from the same crawl.
- Workspace stack was not replaced.
