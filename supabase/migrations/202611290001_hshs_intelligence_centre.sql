-- HSHS World Intelligence Centre
-- Private operational metadata only. Never store student message bodies or report notes here.
create table if not exists public.hshs_admin_reports (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('daily','weekly','monthly','manual')),
  period_start date not null,
  period_end date not null,
  status text not null default 'complete' check (status in ('complete','partial','failed')),
  metrics jsonb not null default '{}'::jsonb,
  summary text,
  ai_used boolean not null default false,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  created_by text,
  unique (report_type, period_start, period_end)
);

create table if not exists public.hshs_automation_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  trigger_type text not null check (trigger_type in ('scheduled','manual')),
  status text not null check (status in ('running','complete','partial','failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  report_id uuid references public.hshs_admin_reports(id) on delete set null,
  details jsonb not null default '{}'::jsonb
);

create index if not exists hshs_admin_reports_period_idx
  on public.hshs_admin_reports (period_end desc, created_at desc);
create index if not exists hshs_automation_runs_started_idx
  on public.hshs_automation_runs (started_at desc);

alter table public.hshs_admin_reports enable row level security;
alter table public.hshs_automation_runs enable row level security;

-- No browser role policies are intentionally created. The Worker uses the
-- Supabase service-role key server-side, which bypasses RLS.
revoke all on public.hshs_admin_reports from anon, authenticated;
revoke all on public.hshs_automation_runs from anon, authenticated;
grant all on public.hshs_admin_reports to service_role;
grant all on public.hshs_automation_runs to service_role;
