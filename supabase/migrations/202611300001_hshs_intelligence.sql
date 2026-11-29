-- HSHS Intelligence Centre: private operational reporting.
-- Apply manually after reviewing in the Supabase SQL editor.
create table if not exists public.hshs_admin_reports (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('daily','weekly','monthly')),
  period_start date not null,
  period_end date not null,
  status text not null default 'complete' check (status in ('complete','partial','failed')),
  metrics jsonb not null default '{}'::jsonb,
  summary text,
  ai_used boolean not null default false,
  generated_at timestamptz not null default now(),
  generated_by text,
  constraint hshs_admin_reports_period_check check (period_end >= period_start),
  constraint hshs_admin_reports_period_unique unique (report_type, period_start)
);

create index if not exists hshs_admin_reports_generated_idx
  on public.hshs_admin_reports (generated_at desc);

create table if not exists public.hshs_automation_runs (
  id uuid primary key default gen_random_uuid(),
  job_key text not null unique,
  job_type text not null,
  status text not null check (status in ('running','complete','partial','failed','skipped')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  details jsonb not null default '{}'::jsonb
);

create index if not exists hshs_automation_runs_started_idx
  on public.hshs_automation_runs (started_at desc);

alter table public.hshs_admin_reports enable row level security;
alter table public.hshs_automation_runs enable row level security;

revoke all on public.hshs_admin_reports from anon, authenticated;
revoke all on public.hshs_automation_runs from anon, authenticated;
grant all on public.hshs_admin_reports to service_role;
grant all on public.hshs_automation_runs to service_role;
