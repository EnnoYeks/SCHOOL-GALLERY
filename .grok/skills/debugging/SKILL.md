---
name: debugging
description: >
  Find the root cause of a failure before changing code. Use when a test, build,
  page, or interaction fails, and whenever the user says bug, error, broken,
  crash, or "doesn't work".
metadata:
  short-description: "Reproduce, read the error, localize, fix the cause, guard it"
user-invocable: false
---

# Debugging

Do not guess a fix and re-run the same thing.

1. **Reproduce.** One command or one click that shows the failure. If you cannot, say so.
2. **Read the error.** The message, the file, the line. Not a paraphrase from memory.
3. **Localize.** Cut the path in half. Confirm which layer is wrong before editing.
4. **Fix the cause.** A null check on top of a bad query is not a fix. A retry loop is not a fix.
5. **Guard it.** A regression test, or a browser check of the same click, so it cannot quietly return.

If the last attempt failed, change something about the next one. Do not run the identical command again.

Do not "fix" by deleting the check, hiding the error, or weakening a test.
