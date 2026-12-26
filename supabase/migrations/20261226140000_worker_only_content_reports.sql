-- Private content reports submitted through the verified application Worker.
-- Browser roles cannot read or write reports directly; the Worker uses service_role.
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  item_table text not null check (item_table in ('posts','photos','videos')),
  item_id uuid not null,
  reporter_id text not null,
  reason text not null check (reason in ('inappropriate','bullying','private_info','spam','other')),
  note text null check (note is null or char_length(note) <= 300),
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now(),
  constraint content_reports_one_per_reporter unique (item_table, item_id, reporter_id)
);
create index if not exists content_reports_status_created_idx
  on public.content_reports (status, created_at desc);
alter table public.content_reports enable row level security;
revoke all on public.content_reports from public, anon, authenticated;
grant all on public.content_reports to service_role;
