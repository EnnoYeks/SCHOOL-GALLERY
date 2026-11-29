-- HSHS World content reports and hidden-content visibility.
-- Apply manually after supabase-migration-studio-fields.sql. Never run automatically.
create or replace function public.hshs_firebase_uid()
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when auth.jwt() ->> 'iss' = 'https://securetoken.google.com/school-gallery-62032'
     and auth.jwt() ->> 'aud' = 'school-gallery-62032'
     and auth.jwt() ->> 'role' = 'authenticated'
     and nullif(auth.jwt() ->> 'sub', '') is not null
    then auth.jwt() ->> 'sub'
    else null
  end
$$;

revoke all on function public.hshs_firebase_uid() from public;
grant execute on function public.hshs_firebase_uid() to anon, authenticated;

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

alter table public.content_reports enable row level security;
revoke all on public.content_reports from anon, authenticated;
grant insert on public.content_reports to authenticated;

drop policy if exists "Firebase users insert own content reports" on public.content_reports;
create policy "Firebase users insert own content reports"
  on public.content_reports for insert to authenticated
  with check (reporter_id = public.hshs_firebase_uid());

-- Hidden and draft content must not be visible through public browser reads.
drop policy if exists "HSHS public posts read" on public.posts;
create policy "HSHS public posts read"
  on public.posts for select to anon, authenticated
  using (status = 'published');

drop policy if exists "HSHS posts visibility restriction" on public.posts;
create policy "HSHS posts visibility restriction"
  on public.posts as restrictive for select to anon, authenticated
  using (status = 'published');

drop policy if exists "HSHS public photos read" on public.photos;
create policy "HSHS public photos read"
  on public.photos for select to anon, authenticated
  using (status is null or status = 'published');

drop policy if exists "HSHS public videos read" on public.videos;
create policy "HSHS public videos read"
  on public.videos for select to anon, authenticated
  using (status is null or status = 'published');
