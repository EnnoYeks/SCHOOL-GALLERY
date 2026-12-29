-- Close the unrestricted browser access to public.users without changing or deleting rows.
alter table public.users enable row level security;

drop policy if exists "App manage users" on public.users;
drop policy if exists "Public read users" on public.users;
drop policy if exists "HSHS users public profile read" on public.users;

revoke all privileges on table public.users from public, anon, authenticated;

-- Only the fields required by the public directory are visible to browser roles.
grant select (id, firebase_uid, username, full_name, photo_url)
  on table public.users to anon, authenticated;

create policy "HSHS users public profile read"
  on public.users for select to anon, authenticated
  using (true);

create or replace view public.public_profiles
  with (security_invoker = true, security_barrier = true) as
  select id, firebase_uid, username, full_name, photo_url
  from public.users;

grant select on public.public_profiles to anon, authenticated;
