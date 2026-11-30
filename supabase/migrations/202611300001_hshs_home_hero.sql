-- HSHS World Home Hero customization
create table if not exists public.hshs_home_hero_settings (
  id text primary key default 'home',
  slides jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table public.hshs_home_hero_settings enable row level security;
revoke all on public.hshs_home_hero_settings from anon, authenticated;
grant all on public.hshs_home_hero_settings to service_role;
