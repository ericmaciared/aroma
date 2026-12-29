-- True when nobody publishes a perfume's pyramid and its notes are in the tiers they usually have.
-- The perfume page says so, and note pages leave these out of "Where it sits".
alter table public.perfumes
  add column if not exists notes_estimated boolean not null default false;
