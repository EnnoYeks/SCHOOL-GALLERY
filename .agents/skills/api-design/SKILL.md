---
name: api-design
description: >
  Design stable server and module boundaries. Use when adding a server function,
  REST handler, or shared type, and whenever the user says API, endpoint,
  contract, or schema.
metadata:
  short-description: "Small contracts: validate, authorize, stable errors"
user-invocable: false
---

# API design

The boundary is the product. Keep it small and boring.

- Name the inputs and outputs before writing the handler. Share that type; do not accept `any`.
- Validate at the boundary. Reject unknown shapes. Do not trust the client for identity or role.
- One error shape: a stable code plus a message safe to show. No stack traces, SQL, or secrets.
- Lists are paginated. Do not return an unbounded table.
- Writes say what they change. Prefer idempotent updates over a silent overwrite of the whole row.
- Do not rename or remove a field that shipped. Add a field instead.
- A handler does one job. Fold shared rules into the existing server helper, not a new framework.

If the app has no accounts, do not add an auth parameter "for later".
