# HSHS World Intelligence Centre setup

The Intelligence Centre is an admin-only operational dashboard. It uses the existing Firebase ID-token verification and Cloudflare Worker admin allowlist. It does not change the media upload pipeline.

## 1. Apply the database migration

Review and apply:

`supabase/migrations/202611290001_hshs_intelligence_centre.sql`

The two tables are private. RLS is enabled and no browser-role policies are created. The Worker service-role key is the only intended data path.

## 2. Cloudflare Worker configuration

Keep the existing bindings and secrets unchanged:

- `MEDIA_BUCKET` (existing R2 bucket binding)
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (secret)
- `ADMIN_EMAILS` (existing verified-admin allowlist)
- `ALLOWED_ORIGINS` (existing site origin configuration)

Add the Workers AI binding named `AI` if AI assistance is wanted. Configure the model using the non-secret variable `AI_MODEL`; the default is `@cf/meta/llama-3.1-8b-instruct`. Without the binding, reports still work and the assistant returns a clear unavailable response.

## 3. Scheduled trigger

Configure a Cron Trigger for `0 5 * * *` (05:00 UTC daily). The Worker scheduled handler generates the previous UTC day's daily report, plus the previous completed week on Mondays and previous completed month on the first day of a month. Reports are upserted by report type and period to prevent duplicate report rows. Automation run records preserve execution history.

## 4. Frontend

The admin page loads `js/admin-intelligence.js` as an ES module and `css/admin-intelligence.css`. It calls only the existing admin Worker origin through `admin-api.js`. The interface supports daily/weekly/monthly reports, aggregate AI questions, announcement drafts, JSON export and browser print / Save as PDF.

## 5. Privacy and safety

- AI context is limited to aggregate counts and operational metadata.
- Do not enter student names, private messages, reporter identities or personal information into the assistant.
- AI drafts and summaries are advisory.
- AI does not ban accounts, remove posts or make disciplinary decisions.
- Missing data is shown as unavailable; it is never replaced with invented values.

## 6. Verification

After applying the migration and deploying the Worker, sign in using an account already authorised by `ADMIN_EMAILS`. Open Admin and confirm the Intelligence Centre loads real counts. Generate a daily report and inspect the automation history. If AI is not configured, report generation should still work while the assistant explains that AI is unavailable.

Deploy the frontend as a Vercel preview first. Do not merge to main or deploy Worker changes to production until the preview and Worker regression tests pass.
