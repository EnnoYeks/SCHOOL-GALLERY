---
name: accessibility-pro
description: "Perform deep accessibility audits and recommend fixes for web projects. Use when checking WCAG compliance, keyboard navigation, screen reader support, color contrast, or ARIA usage."
type: workflow
lifecycle: active
---

# Accessibility Pro — Deep WCAG Audits & Fixes

Audit web projects for accessibility issues and generate actionable fix recommendations. Focuses on WCAG 2.2 AA level.

## When to Use
- User asks for accessibility review, a11y audit, or WCAG check
- After major UI changes
- Before launch

## Core Workflow

1. **Inventory** — Identify key pages, components, and interactive elements.
2. **Automated checks** — Note common issues (missing alt, contrast, labels, focus).
3. **Manual review** — Keyboard nav, focus order, semantic HTML, ARIA.
4. **Score** — Rate severity (critical / major / minor).
5. **Recommend** — Provide specific code-level fixes.

## Output Format
- Summary score (0-100)
- List of issues by severity with location and fix
- Prioritized action items

## Common Issues
| Issue | Fix |
|-------|-----|
| Missing alt text | Add descriptive alt or empty for decorative |
| Low contrast | Adjust colors to meet 4.5:1 |
| No keyboard focus | Ensure all interactive elements are focusable |
| Missing labels | Associate labels with form controls |
