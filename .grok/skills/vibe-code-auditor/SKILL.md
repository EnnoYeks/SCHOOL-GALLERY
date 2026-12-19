---
name: vibe-code-auditor
description: "Detect and audit signs of unreviewed AI-generated (vibe-coded) web projects across design, copy, builder fingerprints, code quality, accessibility/SEO and security. Use when asked to review, audit, crawl, score or spot a vibe-coded website or repo. Only run active tests on targets the user owns or is explicitly authorized to test."
type: workflow
lifecycle: active
---

# 0. PRINCIPLES
- No single tell is proof. Layer signals and report confidence (Low / Medium / High).
- Design and copy tells mean "likely unedited AI defaults", NOT "insecure". Only code and security checks show real risk.
- Never claim a vulnerability without evidence (URL, request, snippet, screenshot note).
- Every finding needs: what, where, evidence, severity, fix.
- Record false positives (e.g. Inter used deliberately, as Linear does; many tells were invented by human designers first and AI amplified their frequency and uniformity).
- Uniformity is the strongest design signal: every section using the identical card/icon template, palette, radius, shadow and padding.
- IDE assistants (Cursor, Claude Code, Windsurf) leave no builder fingerprint; any marker can be deleted with one prompt. Absence of a badge proves nothing (paid plans remove badges).
- LEGAL/ETHICS: Test only your own sites or ones with written permission. Unauthorized testing can be illegal (including in Uganda). Passive observation of public pages is fine; active probing (ID tampering, injection, token replay) needs authorization.

# 1. BACKGROUND: WHY VIBE-CODED PROJECTS FAIL
Vibe coding = telling an AI what you want and accepting output without thorough review or understanding.
- Security is the biggest problem. One benchmark: 57% of an agent's solutions were functionally correct but only 11.8% were secure. Another: best model passed only 12% of vulnerability scenarios; best on SecureVibeBench: 23.8% correct AND secure. Adding vulnerability hints to prompts did not fix it.
- Insecure agents are less than half as likely to plan and test for hidden security risks behind functional requirements.
- Real case: 170 of 1,645 Lovable-built apps had a flaw letting anyone read personal information.
- In a study of 9,041 open-source vibe-coded apps (Claude Code, Lovable), auditing 200 deployed apps found 1,186 vulnerabilities; web apps are the dominant category.
- Unsafe input handling, insecure file operations and exposed credentials = over 70% of findings in one study.
- Four AI-generated e-commerce apps from one spec shared: tokens valid after logout, signing secrets hard-coded as defaults (scanners missed these).
- Misconfigured APIs and auth problems often sit "in the open" on public endpoints; exposed local credentials plus prompt injection / supply-chain attacks can snowball.
- Models are trained on data containing vulnerabilities and replicate them. Models favour code that mostly works over practices that prevent errors => technical debt.
- Models default to a big stack (React, Tailwind, shadcn/ui, Lucide, Inter) even when one HTML file would do.

# 2. PHASE 1: VISUAL / DESIGN TELLS (weight 1 each)
## Colour
- Purple/indigo/violet gradient (Tailwind indigo-500 #6366F1, violet-500 #8B5CF6, purple-500 #A855F7); purple-to-blue or purple-pink-cyan hero; most cited tell
- Purple on near-black (gray-900) dark theme; dark-only with NO light toggle, even for content people read in daylight (recipes, schedules)
- Neon accents (cyan/violet/pink) on near-black with coloured glows: box-shadow: 0 0 20px rgba(139,92,246,0.5)
- Gradient-filled text on headings and big metric numbers with no meaning
- Gradient orbs/bokeh blobs behind hero (sometimes animated or following cursor)
- Cream/beige "tasteful" palette with amber accent (newer tell; purple is migrating here)
- Timid evenly weighted muted palette: no dominant colour, no sharp accent; "one hue pretending to be two"
- Palette unrelated to the project/brand; untouched shadcn palette
- Muted/light-grey text below WCAG AA contrast
## Typography
- Inter / Roboto / system stack as the only face, no pairing, no display face (the tell is the font UNCHOSEN)
- Inter 700 headlines with tight tracking
- Geist (v0 default), Space Grotesk (escape-from-Inter reflex), Instrument Serif (usually italic, enormous, in hero)
- Oversized italic serif hero, or one serif-italic accent word inside a sans headline
- Single family, single weight, flat hierarchy; size steps too close; crushed display letter-spacing
- Many font sizes and random weights, no type scale
- All-caps tracked section labels sprayed everywhere; Title Case On Every Heading/Button
- Monospace used as decoration on ordinary marketing copy
## Hero
- Full formula: eyebrow chip/pill badge ("New", "v2.0 is here", sparkle) + centred 64px+ headline + one-line subhead + two CTAs (gradient "Get Started" + ghost secondary) + glow orb behind; zero deviation; copy fits any product
## Layout / structure
- Exactly three equal feature cards (icon, short heading, two lines); all same height (most consistently named tell)
- Bento grid (the "safe alternative" that is now a tell itself)
- Small rounded-square icon tile stacked above every heading
- Repeated section kickers (FEATURES / PRICING / FAQ)
- Cookie-cutter page order: hero, logo wall, 3-card features, testimonial carousel, stats row, pricing, FAQ, footer with repeated CTA
- Monotonous spacing: identical section padding, same heading size jump, no rhythm; long scroll for little content
- Centred everything
- Same left sidebar + grey-bordered cards on dashboards
- Same rounded card for everything: no hierarchy, no varied density
## Components / surfaces
- Untouched shadcn card: rounded-2xl shadow-lg p-6, 1px light border, default muted primary
- Glassmorphism / glassy navbar applied indiscriminately; uniform radius and shadow everywhere
- 3-4px coloured left-border accent strip on ordinary cards
- Lucide check icons in tinted circles
- Three-tier pricing, "Most Popular" gradient pill on middle tier, monthly/annual toggle, checkmark lists, "Contact us" enterprise tier
- DiceBear avatar fallbacks; rows of five-star testimonials; John/Jane Doe with stock avatars
- Fabricated trust chrome: compliance badges for audits never done, invented user counts, roadmap implying momentum
- Footer: 4-5 link columns (Product/Company/Resources/Legal), "team of passionate developers building the future of X", default favicon, generator attribution
- Emoji as section icons / in headings; glow hover effects on nearly every element
- Default browser scrollbar; unrequested logo; keywords floating above headings
- Stock-style hero images or AI illustrations unrelated to the product
- Formulaic upbeat microcopy: "Let's Go!", exclamation-heavy success states

# 3. PHASE 2: COPY / CONTENT TELLS (weight 1 each)
- Weightless headlines: "Build faster. Ship smarter."; "Transform your X with Y"; all-in-one-platform subhead; strict three-beat lines ("Build, ship, scale")
- Buzzword density: streamline, supercharge, empower, world-class, enterprise-grade, best-in-class, battle-tested, unlock, unleash, robust, seamless, comprehensive; "In today's fast-paced world"
- Em-dash frequency far above human baseline; manufactured-contrast aphorism closing sections; "It's not just X. It's Y."
- FAQ questions that merely paraphrase on-page content
- Placeholders left in: lorem ipsum, "Your Company Name", "[Insert testimonial here]", template's old copyright year
- Same title and meta description on every page, or description copied from first sentence

# 4. PHASE 3: BUILDER FINGERPRINTS (weight 3 each; badge/meta = conclusive)
- Badges: "Edit with Lovable", "Made with Bolt", "Built with v0", "Built on Lovable"
- lovable.dev meta tag, hijacked generator meta tag, builder scripts from builder CDN, default builder subdomain
- Distinctive upload paths for images (most durable; owners rarely rehost every image)
- shadcn @/components/ui/* imports + Geist => v0; Vite scaffold + visible Supabase boilerplate => Bolt; Material Symbols instead of Lucide => Gemini output
- Near-empty HTML shell (one div + hashed bundle) = client-rendered SPA default
- HTML comments like <!-- Hero --> / <!-- Testimonials -->, decorative divider comments, stray emoji in production markup
- Verbatim Tailwind stacks (bg-gradient-to-br from-blue-600 to-purple-500; rounded-2xl shadow-lg p-6); spacing only gap-4 / p-6 / my-8; dark: prefix on every element
- Code/architecture: near-duplicate components (Card.jsx, FeatureCard.jsx, ServiceCard.jsx); wrapper-div soup with single classes; inline styles mixed with CSS framework (patched by re-prompting); unused imports/dead code; inconsistent naming across sessions; comments explaining WHAT not WHY; no .gitignore covering .env/logs; secrets possibly in commit history; check commit history, package.json, lockfile, tests

# 5. PHASE 4: QUALITY, ACCESSIBILITY, SEO (weight 2 each)
- Missing alt text; skipped heading levels / multiple H1s (headings chosen for look, not meaning); div soup
- No form validation; no keyboard support; dead links/buttons; silent form failures
- Console errors; failed network requests; slow loads; frequent errors
- Lighthouse/axe accessibility score below ~70 despite polished visuals
- Duplicate or missing meta tags; empty HTML shell hurting indexing; check Search Console
- Poor colour contrast (light grey on white)

# 6. PHASE 5: SECURITY (weight 5 each; authorized targets only)
Checks:
- Secrets/API keys/tokens in frontend bundle, Sources tab, repo, or default signing secrets in source
- Missing authentication checks; unauthenticated API endpoints (inspect DevTools Network)
- Broken access control: log in as user A, change IDs in URL/API to read user B's data; two-account test; one user seeing another's orders/bookings = database access rules broken
- Missing row-level security (Supabase) / open Firebase rules
- Session lifecycle: log out, replay an old request/token; if still valid = broken
- XSS: unescaped output, document.write with external data (reflected XSS); test inputs like <script> and ' in forms and observe
- Command injection; path traversal; insecure file handling/uploads; insecure deserialization; insecure storage
- Misconfigured APIs/CORS; exposed credentials; supply-chain and prompt-injection exposure (exposed local credentials)
Fixes to recommend: enable RLS/auth rules, move secrets to server env vars and rotate leaked keys, server-side authorization on every endpoint, invalidate tokens on logout, escape/sanitize output, validate input, parameterize queries, add .gitignore for .env, run a scanner AND manual session-lifecycle review (scanners missed session flaws), add tests.

# 7. QUICK MANUAL CHECKS (for the user)
1. DevTools > Network/Sources: look for keys, tokens, open API responses.
2. Make two accounts; try account A's data from B by changing IDs.
3. Log out, replay an old request.
4. Type <script> and ' into forms.
5. Check database rules (Supabase RLS, Firebase).
6. View Source: empty shell? comments? builder paths? Ctrl+F for "lorem ipsum", "Your Company".
7. Run Lighthouse/axe; open console.
8. Toggle test: can visitors switch to light mode? Palette check: do colours relate to the project?
9. Squint test: blur a few sections; do they look interchangeable?

# 8. SCORING
Weights are a suggested starting point (not from sources); calibrate on ~5 known AI-built and ~5 hand-built sites.
- Design/copy tell = 1; quality gap = 2; builder fingerprint = 3 (badge/meta = auto High); security finding = 5
- Report two separate scores:
  A) AI-default likelihood = Phases 1-4 (Low <8, Medium 8-20, High >20; tune after calibration)
  B) Risk = Phase 5 sum, with severity Critical/High/Medium/Low
- A pretty-but-leaky site must rank higher RISK than a plain-but-safe one.
- Confidence rises when signals span multiple categories; falls if only cosmetic tells.

# 9. WARNING SIGNS AFTER LAUNCH
- Seeing other people's information; slow loading; frequent errors; small changes breaking other features (common pattern, not measured by sources).

# 10. OUTPUT FORMAT
1. Summary + confidence for both scores
2. Findings table: Category | Evidence | Severity | Fix
3. Top 5 fixes, security first
4. Design/copy fixes: use brand palette with ONE sparing accent; choose and pair fonts deliberately; keep components but restyle radius/spacing/colour/type; vary density and hierarchy; real copy, real testimonials, real trust claims; type scale with named roles; colour tokens with defined roles; add light mode
5. False-positive notes
6. Limits: what was not tested

# 11. SOURCES USED
Wikipedia (Vibe coding); arXiv "Understanding the (In)Security of Vibe-Coded Applications"; "Is Vibe Coding Safe?" (PMLR/arXiv 2512.03262); SecureVibe (Microsoft Research); Last Secure Code Benchmark; SecureVibeBench (ACL); IBM vibe coding security risks; SBC ERRC e-commerce study; arXiv 2512.11922 technical debt; ACM TechBrief; MakeUseOf 6 tells; Logic and Layers; Fasthosts; febbhav/signs-of-ai-design (GitHub); dev.to developer checklist; Rottoways; Honter Studio; ShipThemes; Digcy; Zenn slop patterns; VibeYourWebsite; Fountain Institute; Sinton Agency; Designpixil; Agent Academy avoid-ai-design.
