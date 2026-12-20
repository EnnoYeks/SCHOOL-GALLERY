---
name: code-review
description: >
  Review a diff before calling work done. Use after a non-trivial change, and
  whenever the user says review, PR, quality, or simplify. Looks for
  correctness, security, accessibility, performance, and leftover code.
metadata:
  short-description: "Diff review: correctness, security, a11y, perf, leftover code"
user-invocable: false
---

# Code review

Read the diff you are about to ship. Do this before the user-facing summary.

Check, in order:

1. **Correctness.** Does it do what was asked, including the empty and error states?
2. **Security.** Secrets, injection, authz, unsanitized HTML. See the `security` skill.
3. **Accessibility.** Names, keyboard, contrast, focus. See the `accessibility` skill.
4. **Performance.** New work on the first screen, unbounded lists, fetches in a loop.
5. **Leftovers.** Unused imports, dead branches, debug logs, commented-out code.

Label anything you still change as blocker, should-fix, or nit. Fix blockers. Leave nits unless they are one line.

Do not widen the feature during review. Do not restyle unrelated files.
