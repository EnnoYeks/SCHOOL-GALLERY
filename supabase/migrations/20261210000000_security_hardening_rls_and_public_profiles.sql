-- Preferred end state: Worker-only writes using the service role.
-- This migration is a temporary bridge only for any remaining authenticated browser inserts during rollout.
-- Do not apply until reviewed. Existing content is preserved.
-- Claim used for Firebase third-party auth: request.jwt.claim.sub (Supabase standard for third-party JWT subject / Firebase uid).
-- Confirm in Supabase Dashboard > Authentication > Third-Party Auth that the Firebase provider maps uid to the sub claim.

-- 1. Enable RLS on public tables that may not have it.
alter table if exists public.posts enable row level security;
alter table if exists public.photos enable row level security;
alter table if exists public.videos enable row level security;
alter table if exists public.events enable row level security;
alter table if exists public.users enable row level security;
alter table if exists public.content_reports enable row level security;
-- Comments, likes and follows are intentionally not changed in this migration:
-- their existing policies and app flows must be audited together before tightening them.

-- 2. Public SELECT policies (anon + authenticated).
-- posts: only published
drop policy if exists "HSHS public posts read" on public.posts;
create policy "HSHS public posts read"
  on public.posts for select to anon, authenticated
  using (status = 'published' or (is_official is true and status is null));

drop policy if exists "HSHS published posts cap" on public.posts;
create policy "HSHS published posts cap"
  on public.posts as restrictive for select to anon, authenticated
  using (status = 'published' or (is_official is true and status is null));

-- photos / videos: status null or published
drop policy if exists "HSHS public photos read" on public.photos;
create policy "HSHS public photos read"
  on public.photos for select to anon, authenticated
  using (status is null or status = 'published');

drop policy if exists "HSHS published photos cap" on public.photos;
create policy "HSHS published photos cap"
  on public.photos as restrictive for select to anon, authenticated
  using (status is null or status = 'published');

drop policy if exists "HSHS public videos read" on public.videos;
create policy "HSHS public videos read"
  on public.videos for select to anon, authenticated
  using (status is null or status = 'published');

drop policy if exists "HSHS published videos cap" on public.videos;
create policy "HSHS published videos cap"
  on public.videos as restrictive for select to anon, authenticated
  using (status is null or status = 'published');

-- events: public read (current product behavior)
drop policy if exists "HSHS public events read" on public.events;
create policy "HSHS public events read"
  on public.events for select to anon, authenticated
  using (true);

-- 3. users is NOT world-readable. Public profile view only.
drop policy if exists "App manage users" on public.users;
drop policy if exists "Public read users" on public.users;
create or replace view public.public_profiles
with (security_invoker = true, security_barrier = true) as
select
  id,
  firebase_uid,
  username,
  full_name,
  photo_url
from public.users;

grant select on public.public_profiles to anon, authenticated;

-- RLS on users itself: own row only, matched to Firebase uid (sub claim).
drop policy if exists "HSHS users self select" on public.users;
create policy "HSHS users self select"
  on public.users for select to authenticated
  using (firebase_uid = (current_setting('request.jwt.claim.sub', true)));

drop policy if exists "HSHS users self update" on public.users;
create policy "HSHS users self update"
  on public.users for update to authenticated
  using (firebase_uid = (current_setting('request.jwt.claim.sub', true)))
  with check (firebase_uid = (current_setting('request.jwt.claim.sub', true)));

revoke insert, delete, update, select on public.users from anon, authenticated;
-- Public profile fields only: the view runs with invoker privileges, so grant only these columns.
grant select (id, firebase_uid, username, full_name, photo_url) on public.users to anon, authenticated;
drop policy if exists "HSHS users public profile read" on public.users;
create policy "HSHS users public profile read"
  on public.users for select to anon, authenticated
  using (true);
-- Only non-privileged public profile fields may be changed from an authenticated session.
grant update (username, full_name, photo_url, bio, class_year, house) on public.users to authenticated;

-- 4. Revoke all writes from browser roles. Preferred: Worker service-role only.
drop policy if exists "hshs_public_insert_posts" on public.posts;
drop policy if exists "hshs_public_insert_photos" on public.photos;
drop policy if exists "hshs_public_insert_videos" on public.videos;
revoke insert, update, delete on public.posts from anon, authenticated;
revoke insert, update, delete on public.photos from anon, authenticated;
revoke insert, update, delete on public.videos from anon, authenticated;
revoke insert, update, delete on public.events from anon, authenticated;

-- Temporary narrow bridge (commented; enable only if current publish flow still needs browser insert).
-- If enabled, also keep the BEFORE trigger below that forces safe column values.
--
-- drop policy if exists "HSHS narrow posts insert" on public.posts;
-- create policy "HSHS narrow posts insert"
--   on public.posts for insert to authenticated
--   with check (
--     author_id = (current_setting('request.jwt.claim.sub', true))
--     and author_role = 'user'
--     and is_official = false
--     and featured = false
--     and status in ('published', 'pending')
--   );
-- (Similar policies can be added for photos/videos if required. Prefer moving all inserts to the Worker.)

-- 5. BEFORE INSERT/UPDATE trigger that forces safe values even if a narrow policy is later enabled.
-- RLS alone is not enough because the client chooses the columns.
create or replace function public.hshs_force_safe_author_fields()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  caller_uid text := current_setting('request.jwt.claim.sub', true);
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.author_id := caller_uid;
    if tg_table_name = 'posts' then
      new.author_role := 'user';
      new.is_official := false;
    end if;
    new.featured := false;
    if new.status is null or new.status not in ('published', 'pending') then
      new.status := 'published';
    end if;
  elsif tg_op = 'UPDATE' then
    new.author_id := old.author_id;
    if tg_table_name = 'posts' then
      new.author_role := old.author_role;
      new.is_official := old.is_official;
    end if;
    new.featured := old.featured;
  end if;
  return new;
end;
$$;

revoke all on function public.hshs_force_safe_author_fields() from public, anon, authenticated;

drop trigger if exists hshs_force_safe_fields_posts on public.posts;
create trigger hshs_force_safe_fields_posts
  before insert or update on public.posts
  for each row execute function public.hshs_force_safe_author_fields();

drop trigger if exists hshs_force_safe_fields_photos on public.photos;
create trigger hshs_force_safe_fields_photos
  before insert or update on public.photos
  for each row execute function public.hshs_force_safe_author_fields();

drop trigger if exists hshs_force_safe_fields_videos on public.videos;
create trigger hshs_force_safe_fields_videos
  before insert or update on public.videos
  for each row execute function public.hshs_force_safe_author_fields();

-- End of migration.
