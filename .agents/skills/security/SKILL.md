---
name: security
description: >
  Harden web app code against the OWASP Top 10. Use when writing auth, data
  access, forms, uploads, HTML rendering, or dependencies, and whenever the
  user says security, secrets, XSS, injection, or OWASP. Defense only — never
  write exploits, payloads, or attack procedures.
metadata:
  short-description: "Defensive OWASP hardening: secrets, injection, authz, XSS"
user-invocable: false
---

# Security

Prevent the common failures. Do not produce exploit steps, payloads, or attack how-tos.

- Secrets stay server-side. No keys in client code, `VITE_` variables, or committed `.env` files.
- Query parameters are bound, never concatenated. Validate every input at the server boundary.
- Authorize on the server for every read and write. Ignore a user id sent by the client.
- Do not inject unsanitized HTML. Avoid `dangerouslySetInnerHTML` with user content.
- Cookie sessions need CSRF protection. Do not roll a password store; use the platform's auth.
- Uploads: limit size and type, do not trust the filename, do not serve them as HTML.
- No open redirects. Redirect targets are a fixed allow-list.
- Pin dependencies. Do not install a package or a skill script you have not read.
- Public mutations are user-initiated and rate-limited. Errors do not leak SQL, stack traces, or secrets.

If a change touches auth, data, or HTML, re-read this list against the diff before saying it is done.
