-- Unified comments for posts, photos and videos.
-- Apply manually only after reviewing Firebase Third-Party Auth setup.
-- This migration preserves existing comment rows and does not backfill or rewrite them.

create or replace function public.hshs_firebase_uid()
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when auth.jwt() ->> 'iss' = 'https://securetoken.google.com/school-gallery-62032'
     and auth.jwt() ->> 'aud' = 'school-gallery-62032'
     and nullif(auth.jwt() ->> 'sub', '') is not null
    then auth.jwt() ->> 'sub'
    else null
  end
$$;

revoke all on function public.hshs_firebase_uid() from public;
grant execute on function public.hshs_firebase_uid() to anon, authenticated;

-- Derive author identity from the verified Firebase JWT and profile table.
-- Never accept author_id or author supplied by the browser.
create or replace function public.hshs_prepare_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  verified_uid text;
  profile_name text;
begin
  verified_uid := public.hshs_firebase_uid();
  if verified_uid is null then
    raise exception 'A verified Firebase account is required to comment.'
      using errcode = '42501';
  end if;

  new.collection := lower(btrim(coalesce(new.collection, 'posts')));
  if new.collection not in ('posts', 'photos', 'videos') then
    raise exception 'Unsupported comment collection.' using errcode = '22023';
  end if;

  new.text := btrim(coalesce(new.text, ''));
  if char_length(new.text) < 1 or char_length(new.text) > 240 then
    raise exception 'Comments must contain between 1 and 240 characters.'
      using errcode = '22023';
  end if;

  if new.post_id is null then
    raise exception 'A content item is required.' using errcode = '23502';
  end if;

  if new.collection = 'posts' then
    perform 1 from public.posts
      where id = new.post_id
        and (status = 'published' or (is_official is true and status is null));
  elsif new.collection = 'photos' then
    perform 1 from public.photos
      where id = new.post_id and coalesce(status, 'published') = 'published';
  else
    perform 1 from public.videos
      where id = new.post_id and coalesce(status, 'published') = 'published';
  end if;

  if not found then
    raise exception 'The content item does not exist or is not published.'
      using errcode = '23503';
  end if;

  select coalesce(nullif(btrim(u.full_name), ''), nullif(btrim(u.username), ''))
    into profile_name
    from public.users u
    where u.firebase_uid = verified_uid
    limit 1;

  new.author_id := verified_uid;
  new.created_at := now();
  new.author := coalesce(
    profile_name,
    nullif(btrim(auth.jwt() ->> 'name'), ''),
    'HSHS Student'
  );
  return new;
end;
$$;

revoke all on function public.hshs_prepare_comment() from public;

drop trigger if exists hshs_prepare_comment_before_insert on public.comments;
create trigger hshs_prepare_comment_before_insert
before insert on public.comments
for each row execute function public.hshs_prepare_comment();

-- Counts are aggregated in SQL, avoiding client-side row limits and stale counters.
create or replace function public.hshs_comment_counts(
  p_collection text,
  p_post_ids uuid[]
)
returns table(post_id uuid, comment_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.post_id, count(*)::bigint
  from public.comments c
  where c.collection = p_collection
    and c.post_id = any(coalesce(p_post_ids, '{}'::uuid[]))
  group by c.post_id
$$;

revoke all on function public.hshs_comment_counts(text, uuid[]) from public;
grant execute on function public.hshs_comment_counts(text, uuid[]) to anon, authenticated;

alter table public.comments enable row level security;

-- Remove the currently unrestricted INSERT policy and any earlier video-only policies.
drop policy if exists "App insert comments" on public.comments;
drop policy if exists "Firebase users insert own video comments" on public.comments;
drop policy if exists "Firebase users delete own video comments" on public.comments;
drop policy if exists "Firebase users insert own comments" on public.comments;
drop policy if exists "Firebase users delete own comments" on public.comments;

-- Public comments remain readable to signed-out visitors.
drop policy if exists "Public read comments" on public.comments;
create policy "Public read comments"
  on public.comments for select to anon, authenticated
  using (true);

create policy "Firebase users insert own comments"
  on public.comments for insert to authenticated
  with check (
    author_id = public.hshs_firebase_uid()
    and collection in ('posts', 'photos', 'videos')
    and char_length(btrim(text)) between 1 and 240
  );

create policy "Firebase users insert own comments anon"
  on public.comments for insert to anon
  with check (
    author_id = public.hshs_firebase_uid()
    and collection in ('posts', 'photos', 'videos')
    and char_length(btrim(text)) between 1 and 240
  );

create policy "Firebase users delete own comments"
  on public.comments for delete to authenticated
  using (
    author_id = public.hshs_firebase_uid()
    and collection in ('posts', 'photos', 'videos')
  );

create policy "Firebase users delete own comments anon"
  on public.comments for delete to anon
  using (
    author_id = public.hshs_firebase_uid()
    and collection in ('posts', 'photos', 'videos')
  );

-- The Data API exposes only the operations required by the comments feature.
revoke all on table public.comments from public, anon, authenticated;
grant select on table public.comments to anon, authenticated;
grant insert, delete on table public.comments to authenticated;
grant insert, delete on table public.comments to anon;

create index if not exists comments_collection_post_created_idx
  on public.comments (collection, post_id, created_at);
