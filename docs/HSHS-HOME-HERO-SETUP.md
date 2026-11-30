# HSHS World Home Hero customization

This feature lets verified admins upload and manage up to 8 Home Hero images. Images are uploaded through the existing Admin R2 upload flow; only the slide configuration is stored in Supabase. Active images are served publicly by the Worker read-only route.

## Setup

1. Review and apply `supabase/migrations/202611300001_hshs_home_hero.sql` in the existing Supabase project.
2. Confirm the existing Worker has its current `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` configuration, then deploy the updated `worker/hshs-r2-sign.js` to the existing `hshs-r2-sign` Worker. Do not create another bucket or Worker.
3. Deploy the frontend as a Vercel Preview.
4. Sign in with a verified account already listed in the Worker `ADMIN_EMAILS` allowlist.
5. Open Admin → Hero pictures, upload images, enable/disable, reorder and Save.
6. Open the Home page in a fresh tab and confirm the enabled pictures crossfade behind the existing Hero content.

## Limits and fallback

- Maximum 8 configured slides.
- JPG, PNG and WebP only, up to 20 MB per image.
- The feature uses existing `HshsStorage.uploadAdmin` and R2 uploads.
- Home uses the current default media-slot Hero if the settings route is unavailable or no slides are enabled.
- Removing a slide removes it from the configuration, but does not delete the underlying R2 object. R2 cleanup is intentionally not part of this first version.
- The public Worker route exposes only enabled slide URL/alt/order fields; editing is behind verified-admin authentication.
- No production deployment or merge is performed by this branch.
