-- Data API grants. Supabase no longer exposes new public tables to the Data API
-- (supabase-js) automatically, so each role gets explicit privileges here.
-- Row level security policies in the init migration still decide which rows.

-- Everyone, signed in or not, can read the catalogue and the social layer.
grant select on
  public.profiles, public.houses, public.perfumers, public.perfumes,
  public.perfume_perfumers, public.notes, public.perfume_notes,
  public.perfume_accords, public.shops, public.offers,
  public.follows, public.likes, public.collection_items, public.reviews
to anon, authenticated;

-- Signed-in users write only what their policies allow.
grant update on public.profiles to authenticated;
grant insert, delete on public.follows, public.likes to authenticated;
grant insert, update, delete on public.collection_items, public.reviews to authenticated;

-- Server-side scripts (scraping, enrichment) use the service role.
grant select, insert, update, delete on all tables in schema public to service_role;
