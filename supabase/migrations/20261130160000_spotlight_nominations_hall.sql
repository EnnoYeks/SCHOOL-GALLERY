-- Spotlight nominations, curated Hall of Fame, and anniversary settings.
-- Apply manually after reviewing. API writes use the Supabase service role.
create table if not exists public.spotlight_nominations (
  id uuid primary key default gen_random_uuid(),
  nominee_name text not null check (char_length(btrim(nominee_name)) between 1 and 80),
  category text not null check (category in ('academics','sports','arts','leadership','community','events')),
  achievement text not null check (char_length(btrim(achievement)) between 5 and 500),
  nominated_by text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists public.spotlight_hall_of_fame (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  category text not null default 'community' check (category in ('academics','sports','arts','leadership','community','events')),
  portrait_url text not null default '',
  editorial text not null default '' check (char_length(editorial) <= 500),
  achievement text not null default '' check (char_length(achievement) <= 1000),
  published boolean not null default false,
  position integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.spotlight_settings (
  setting_key text primary key,
  setting_value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.spotlight_nominations enable row level security;
alter table public.spotlight_hall_of_fame enable row level security;
alter table public.spotlight_settings enable row level security;
drop policy if exists "Spotlight nominations read" on public.spotlight_nominations;
drop policy if exists "Spotlight nominations insert" on public.spotlight_nominations;
drop policy if exists "Spotlight hall public read" on public.spotlight_hall_of_fame;
drop policy if exists "Spotlight settings public read" on public.spotlight_settings;
create policy "Spotlight hall public read" on public.spotlight_hall_of_fame for select to anon, authenticated using (published = true);
create policy "Spotlight settings public read" on public.spotlight_settings for select to anon, authenticated using (setting_key = 'anniversary');
revoke all on public.spotlight_nominations, public.spotlight_hall_of_fame, public.spotlight_settings from anon, authenticated;
grant select on public.spotlight_hall_of_fame, public.spotlight_settings to anon, authenticated;
-- No direct client access to nominations; verified submissions and admin moderation go through server APIs.
