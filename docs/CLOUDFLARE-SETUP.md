# HSHS World Cloudflare deployment checklist

This file prepares the production configuration. It does not deploy anything or contain credentials.

## Existing application values

- Worker name: `hshs-r2-sign`
- Worker entry: `worker/hshs-r2-sign.js`
- R2 bucket: `hshs-world-media`
- R2 binding name: `MEDIA_BUCKET`
- Current Worker URL used by the site: `https://hshs-r2-sign.ennoyeks.workers.dev`
- Current public media base: `https://pub-cf880c90c5ff4ca697baac59284a6024.r2.dev`
- Allowed website origin: `https://hshsgallery.vercel.app`
- Supabase project URL: `https://hhlogdqpgjiajeufwnop.supabase.co`

## Before deployment

- [ ] Confirm access to the Cloudflare account that owns the `hshs-world-media` bucket.
- [ ] Confirm the bucket exists and contains the current media objects.
- [ ] Confirm the existing `hshs-r2-sign` Worker and its current production settings.
- [ ] Confirm the current public `r2.dev` URL still serves intended public media.
- [ ] Do not create a replacement bucket or delete/rename the existing bucket.
- [ ] Keep the existing Worker URL until a replacement is deployed and tested.

## Production Worker configuration

The repository-root `wrangler.toml` defines the production Worker name, entry file, R2 binding, Supabase URL, allowed site origin, and optional Workers AI binding.

Configure these Worker variables in Cloudflare:

- `ADMIN_EMAILS`: comma-separated allowlist of verified administrator email addresses.
- `ALLOWED_ORIGINS`: `https://hshsgallery.vercel.app` (add another origin only when that deployment is intentionally supported).
- `SUPABASE_URL`: the Supabase project URL shown above.

Add this as a Worker secret, never as a plain variable or frontend value:

- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase service-role key.

The R2 bucket must be bound to the Worker using the exact binding name `MEDIA_BUCKET` and bucket `hshs-world-media`.

## GitHub Actions secrets

These are separate from Worker settings. Add them to the repository's Actions secrets only when the corresponding services are configured.

| Secret | Used by |
| --- | --- |
| `R2_ENDPOINT` | Media processing and B2 backup |
| `R2_KEY_ID` | Media processing and B2 backup |
| `R2_SECRET` | Media processing and B2 backup |
| `R2_BUCKET` | Media processing and B2 backup; value must be `hshs-world-media` |
| `SUPABASE_URL` | Media processing and trending refresh |
| `SUPABASE_SERVICE_KEY` | Media processing and trending refresh |
| `B2_ENDPOINT` | Backup job |
| `B2_KEY_ID` | Backup job |
| `B2_APP_KEY` | Backup job |
| `B2_BUCKET` | Backup job |

Never paste any of these values into GitHub issues, pull requests, source files, or chat.

## Safe deployment and verification order

1. Inspect current Worker settings and compare them with `wrangler.toml`.
2. Confirm the R2 binding points to the existing bucket.
3. Add Worker variables and the service-role secret.
4. Deploy the Worker from the repository root only after reviewing the exact account and Worker name.
5. Verify the Worker health route, authenticated upload, object ownership checks, public published-media reads, and admin authorization.
6. Verify GitHub Actions secrets separately; run media processing, trending refresh, and B2 backup as independent jobs.
7. Verify a backup can be restored before treating it as a reliable backup.

## Custom media domain (optional, later)

A custom hostname such as `media.hshsworld.online` requires the domain's DNS zone to be active in the same Cloudflare account and the R2 custom domain to be configured. The current `r2.dev` public base can remain in use until that is confirmed. Do not change frontend media URLs before the custom hostname has been verified end-to-end.

## Important deployment boundary

The repository configuration and checklist do not prove that the Worker, R2 bucket, secrets, CORS settings, or custom domain are configured in Cloudflare. Those must be checked in the actual account before deployment or live verification.
