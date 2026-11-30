-- Event descriptions and cover images for HSHS World event stories.
alter table public.events
  add column if not exists description text not null default '',
  add column if not exists cover_url text not null default '';

alter table public.events
  add constraint events_description_length_check
  check (char_length(description) <= 2000);

alter table public.events
  add constraint events_cover_url_length_check
  check (char_length(cover_url) <= 600);
