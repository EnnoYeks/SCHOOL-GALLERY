-- HSHS Studio optional metadata fields.
-- Apply manually before deploying the frontend. This migration is NOT run automatically.
alter table public.posts
  add column if not exists alt_text text,
  add column if not exists event_id uuid references public.events(id) on delete set null;

alter table public.photos
  add column if not exists alt_text text,
  add column if not exists event_id uuid references public.events(id) on delete set null;

alter table public.videos
  add column if not exists alt_text text,
  add column if not exists event_id uuid references public.events(id) on delete set null;
