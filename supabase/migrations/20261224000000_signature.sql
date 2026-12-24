-- The one perfume that's most someone, shown at the top of their account page.
-- Keyed by slug, like image reports, so it needs no lookup. The profile policies and grants already cover it.
alter table public.profiles
  add column if not exists signature text references public.perfumes (slug) on update cascade on delete set null;
