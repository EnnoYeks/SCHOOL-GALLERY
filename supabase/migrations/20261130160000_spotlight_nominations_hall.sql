-- Spotlight nominations and Hall of Fame records. Review and apply manually.
create table if not exists public.spotlight_nominations (
  id uuid primary key default gen_random_uuid(),
  nominee_name text not null check (char_length(btrim(nominee_name)) between 1 and 80),
  category text not null check (category in ('academics','sports','arts','leadership','community','events')),
  achievement text not null check (char_length(btrim(achievement)) between 1 and 500),
  nominated_by text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists public.spotlight_hall_of_fame (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  title text not null default '',
  category text not null default 'community',
  portrait_url text not null default '',
  editorial text not null default '' check (char_length(editorial) <= 500),
  achievement text not null default '' check (char_length(achievement) <= 500),
  published boolean not null default false,
  position integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.spotlight_nominations enable row level security;
alter table public.spotlight_hall_of_fame enable row level security;
drop policy if exists "Spotlight nominations read" on public.spotlight_nominations;
create policy "Spotlight nominations read" on public.spotlight_nominations for select to authenticated using (true);
drop policy if exists "Spotlight nominations insert" on public.spotlight_nominations;
create policy "Spotlight nominations insert" on public.spotlight_nominations for insert to authenticated with check (
  nominated_by = auth.jwt()->>'sub'
  and auth.jwt()->>'iss' = 'https://securetoken.google.com/school-gallery-62032'
  and auth.jwt()->>'aud' = 'school-gallery-62032'
);
drop policy if exists "Spotlight hall public read" on public.spotlight_hall_of_fame;
create policy "Spotlight hall public read" on public.spotlight_hall_of_fame for select to anon, authenticated using (published = true);
revoke all on public.spotlight_nominations, public.spotlight_hall_of_fame from anon, authenticated;
grant select, insert on public.spotlight_nominations to authenticated;
grant select on public.spotlight_hall_of_fame to anon, authenticated;
