---
name: accessibility
description: >
  Build interfaces that meet WCAG 2.2 AA. Use on any UI, form, nav, dialog,
  gallery, or motion work, and whenever the user says accessibility, a11y,
  screen reader, keyboard, contrast, or WCAG.
metadata:
  short-description: "WCAG 2.2 AA: names, keyboard, contrast, focus, reduced motion"
user-invocable: false
---

# Accessibility

Ship WCAG 2.2 AA as part of the feature, not a later pass.

- Every control has an accessible name (label, `aria-label`, or visible text). Icon-only buttons included.
- Use a real `<button>`, `<a>`, or form control. A clickable `<div>` needs a role, a keyboard handler, and a tab stop.
- Visible focus. Never remove the outline without replacing it.
- Text contrast at least 4.5:1. UI boundaries and focus rings at least 3:1. Do not encode state by color alone.
- Images: useful `alt`, or `alt=""` when decorative. No text baked only into a bitmap.
- Forms: label tied to the field, errors in text next to the field, and announced (`aria-invalid`, `aria-describedby`).
- Dialogs: focus moves in, stays trapped, and returns to the trigger. Escape closes.
- Hit targets at least 44px. Honor `prefers-reduced-motion`.
- Headings in order. One language on `<html>`.

Before calling UI done, tab through the new flow once and fix anything you cannot reach or name.
