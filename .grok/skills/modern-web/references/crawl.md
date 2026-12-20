# How to crawl

## Query patterns

Run at least two. Put the concrete thing in the query — library, API, or
pattern — not the word "modern" alone. For UI, one query must hunt a prototype.

- `"<api or css feature>" baseline OR "widely available"`
- `"<feature>" site:developer.mozilla.org`
- `"<library>" release notes` plus the current year
- `"<package>" deprecated OR superseded alternative`
- `"<pattern>" <framework you are already on>` plus the current year (TanStack Start, React 19, Tailwind v4)
- `caniuse <feature>` or `webstatus <feature>` when it is a browser capability
- `Google <surface> prototype` and `site:design.google OR site:m3.material.io OR site:web.dev <surface>`
- `<surface> prototype` plus one peer the first search shows is trending (Apple, Microsoft, a labs demo, a design-system doc)

Then `browse_page` the best primary URL **and**, for UI, the prototype page.
Instructions to the summarizer must ask for: current recommended API, what it
replaced, browser/support status, the page's date or version, and — on a
prototype — layout regions, components, motion, states, and any code sample.
Do not stop on the search snippet.

## Source rank

Use the highest rank you can open. A lower rank never overrides a higher one.

1. **Primary** — spec, MDN, official docs, official release notes, caniuse,
   web-platform-status, the maintainer's GitHub releases or RFCs, and the
   prototype's own page (design.google, Material, Google Labs, web.dev, or the
   peer's design-system / labs doc).
2. **Secondary** — web.dev articles that only recap, the framework's own blog,
   a maintainer's recent post. Fine as a pointer; confirm on a primary source
   before you ship it.
3. **Ignore as authority** — undated listicles, "top 10 libraries" posts,
   AI-written roundups, Stack Overflow answers older than ~2 years unless a
   primary source still agrees, anything that names a version you cannot see
   on a primary page.

## What counts as modern

All of these:

- **Current stable practice**, not the newest unstable experiment.
- **A prototype you opened this turn** from Google or a trending peer, copied
  into this stack (see `prototypes.md`).
- **Fits this deploy target** — Vercel, no runtime filesystem, this template's
  pinned stack (see the skill). A technique that only works in a local Node
  script is not a recommendation for the app.
- **Confirmed this turn.** A version number, flag, or API you did not see in
  a result you opened is treated as unknown. Say unknown rather than guessing.
- **Newer than the default in memory** when both still work and the newer one
  is baseline or officially recommended. Example shape: a platform primitive
  (`popover`, CSS anchor positioning, view transitions) over a heavy legacy
  widget, when support is good enough for the audience.

Not modern:

- A pre-1.0 rewrite of the app because a blog said the old way is dead.
- Swapping TanStack / React / Tailwind for something else that searched well.
- A single recent tweet with no docs behind it.
- Adding a dependency when the platform already does the job.
- A "Google-style" layout you remember but did not open.

## Deprecation check

Before you type an API you remember, search `"<name>" deprecated`. If the
primary docs mark it deprecated or superseded, use the replacement. If the
docs still bless it, it is allowed even if it is old — say that, and still
recommend the newer siblings you found.
