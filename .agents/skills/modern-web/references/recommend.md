# Recommend more of it

The crawl is wasted if you copy one prototype and then go quiet, or if you
dump an unrelated trend list. Recommend **more prototypes and techniques from
the same verified cluster**.

## Find the cluster

After the first prototype and primary source, search once more for siblings:

- Other prototypes on the same site (the next Google or peer pattern for this surface).
- Same spec family (popover + dialog + invoker commands, container queries +
  anchor positioning + scroll-driven animation, and so on).
- Same official guide's "related" / "see also" links — open those, don't guess them.
- The current way to do the *next* obvious piece of this app, only if a source
  you opened actually describes it.

Drop anything you did not open.

## What to say

In the user-facing close, name the prototype you copied (title + URL), then
under a short **Also current** heading write **2–4 lines**. Each line:

- **What** — the other prototype, technique, or API, named specifically.
- **Why now** — one clause tied to the source (the prototype you opened, baseline, the documented replacement).
- **Status** — `in this build` or `next, not built`.

No line that could have been written without the crawl. No "consider
performance" filler.

## What to build

| Situation | Build it now | Only recommend |
|---|---|---|
| The prototype that matches the surface the user asked for | Yes — copy its structure and behavior into this stack | Name 2 more you did not build |
| Modern replacement for the feature the user asked for | Yes | — |
| Dated API you almost typed, docs name a successor | Yes, the successor | Mention the one you rejected |
| Sibling technique, same feature, no new dependency | Yes if it is a few lines | Otherwise recommend |
| A second prototype, new dependency, or a different product idea | No | Yes, one line |
| Their logo, name, or a clone of a logged-in commercial app | No | — |
| Experiment that is not baseline and not in official "use this" docs | No | Only if you label it experimental |

Cap the built work at the requested feature, copied from one prototype, plus a
zero-cost sibling. Recommending more is not permission to widen the app.

## Voice

Say it like a person who just opened the prototype, not a bibliography. One
source link per line is enough. If you could not verify a sibling, omit it —
a short list of real hits beats four soft maybes.
