# Copy prototypes from trending product orgs

Google and its peers publish the prototypes everyone else copies later. This
skill copies one of those **in the same turn**, into this app, instead of
describing it.

## Who to copy

Search. Do not use a memorized shortlist. Always include **Google**, plus
whoever the live results show is trending for this kind of product.

Start queries, then follow what comes back:

- `Google <surface> prototype` — design.google, Material, Google Labs, Chrome / web.dev patterns
- `site:m3.material.io <component>` or `site:design.google <pattern>`
- `site:web.dev/patterns <pattern>`
- `<surface> prototype Apple OR Microsoft OR "design system"` plus the current year
- `trending developer <surface> prototype` when the user said trending developers — open the actual demo, case study, or repo, not a listicle

A source counts only if you opened a page of theirs this turn: a labs demo, a
design-system doc, a public case study, or a public code sample. A name on a
roundup does not count.

## What "copy" means

Reproduce the prototype's **structure and behavior** in this stack (React,
Tailwind, this app's tokens from `design-ui`):

- Regions and hierarchy — what sits where, what is primary
- Component anatomy — search field, sheet, nav rail, card, empty state
- Motion and state changes the writeup or code sample actually specifies
- The interaction sequence — open, filter, select, dismiss

Do **not** copy:

- Their name, logo, wordmark, or trademark colors as if this product were theirs
- Proprietary illustration, photography, or marketing copy
- A pixel clone of a logged-in commercial app (Gmail, YouTube, Maps). Copy the
  **public prototype or design-system pattern**, then keep this app's identity

If the user names a product ("like Google"), copy the public interaction
pattern. Inspired, not an impersonation.

## How to extract it

1. `web_search` for a Google prototype of this surface and one peer.
2. `browse_page` the prototype **and** its written spec or code sample. Ask
   for layout regions, components, motion, states, and any code or token values.
3. If a public code sample exists (web.dev, Material Web, a labs repo), follow
   that structure. Do not invent the layout from a vague memory of the brand.
4. Rebuild it here. Map their tokens onto this app's `@theme` tokens. Do not
   paste their hex as a second palette unless the user asked for that brand.
5. In the user-facing close, name the prototype you copied (title + URL) and
   two more from the same crawl you did not build.

## When there is no prototype

If search cannot find a live prototype, say so. Build the modern documented
pattern instead. Do not fake a "Google-style" UI from memory and call it a copy.

## Fit the surface

Copy the prototype that matches the surface you are building. A chat gets a
current chat prototype, not a dashboard. One prototype drives the build. The
others are the "Also current" recommendations.
