---
name: performance-pro
description: "Audit web performance and recommend optimizations. Use when checking load times, Core Web Vitals, image optimization, bundle size, or rendering performance."
type: workflow
lifecycle: active
---

# Performance Pro — Web Performance Audits

Identify performance bottlenecks and suggest concrete optimizations for web projects.

## When to Use
- User asks about site speed, load time, or Core Web Vitals
- After adding heavy assets or new features
- Pre-launch performance review

## Core Workflow

1. **Identify assets** — Images, scripts, styles, fonts.
2. **Check common issues** — Large images, render-blocking resources, missing lazy loading.
3. **Metrics focus** — LCP, INP, CLS notes.
4. **Recommendations** — Specific optimizations with expected impact.

## Output Format
- Performance summary
- Top bottlenecks
- Prioritized fixes (high/medium/low impact)

## Common Optimizations
- Convert images to modern formats
- Add lazy loading
- Defer non-critical JS
- Minimize CSS/JS
- Use proper caching headers
