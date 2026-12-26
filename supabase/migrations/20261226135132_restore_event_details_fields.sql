-- Add event descriptions and cover images without changing existing events.
alter table public.events
  add column if not exists description text not null default '',
  add column if not exists cover_url text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'events_description_length_check' and conrelid = 'public.events'::regclass) then
    alter table public.events add constraint events_description_length_check check (char_length(description) <= 2000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'events_cover_url_length_check' and conrelid = 'public.events'::regclass) then
    alter table public.events add constraint events_cover_url_length_check check (char_length(cover_url) <= 600) not valid;
  end if;
end $$;
