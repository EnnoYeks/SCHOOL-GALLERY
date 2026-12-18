-- Lock browser writes. Apply in the Supabase SQL editor.
-- The Cloudflare Worker uses the service role and is not affected.

alter table if exists public.posts enable row level security;
alter table if exists public.photos enable row level security;
alter table if exists public.videos enable row level security;
alter table if exists public.events enable row level security;

revoke insert, update, delete on table public.posts from anon, authenticated;
revoke insert, update, delete on table public.photos from anon, authenticated;
revoke insert, update, delete on table public.videos from anon, authenticated;
revoke insert, update, delete on table public.events from anon, authenticated;

-- Public can still read published posts. Writes stay on the Worker.
grant select on table public.posts, public.photos, public.videos, public.events to anon, authenticated;
