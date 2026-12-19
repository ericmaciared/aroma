-- Catalogue fields the site pages need, matching what the Parfumo scrape gives us,
-- plus a search function for /search.

-- ---------- perfumes: scraped fields ----------
alter table public.perfumes
  add column image_path text,                 -- path in the "bottles" storage bucket, e.g. chanel/bleu-de-chanel-eau-de-parfum.webp
  add column gender text check (gender in ('women', 'men', 'unisex')),
  add column rating numeric(3, 1) check (rating between 0 and 10),          -- Parfumo scent score out of 10
  add column rating_votes integer not null default 0,
  add column longevity_score numeric(3, 1) check (longevity_score between 0 and 10),
  add column sillage_score numeric(3, 1) check (sillage_score between 0 and 10),
  add column source_url text;

-- Notes the source lists without top, heart and base tiers.
alter type public.note_position add value if not exists 'general';

-- ---------- bottle images ----------
insert into storage.buckets (id, name, public)
values ('bottles', 'bottles', true)
on conflict (id) do nothing;

-- ---------- search ----------
create extension if not exists pg_trgm with schema extensions;

create index perfumes_name_trgm on public.perfumes using gin (name extensions.gin_trgm_ops);
create index houses_name_trgm on public.houses using gin (name extensions.gin_trgm_ops);
create index notes_name_trgm on public.notes using gin (name extensions.gin_trgm_ops);
create index perfumes_house_idx on public.perfumes (house_id);
create index perfumes_rating_votes_idx on public.perfumes (rating_votes desc);
create index perfume_accords_family_idx on public.perfume_accords (family, strength desc);
create index perfume_notes_note_idx on public.perfume_notes (note_id);

-- One page of perfume cards for /search. q matches perfume name, house name or a note.
-- accord keeps perfumes that have that family among their top three accords.
-- Returns the total match count on every row, for paging.
create function public.search_perfumes(
  q text default null,
  accord public.accord_family default null,
  house text default null,            -- house slug
  concentration text default null,
  sort text default 'popular',        -- popular | newest | name
  page_size int default 24,
  page int default 1
)
returns table (
  slug text, name text, house_slug text, house_name text, launch_year smallint,
  concentration text, image_path text, rating numeric, rating_votes integer,
  accords jsonb, total bigint
)
language sql stable security invoker set search_path = '' as $$
  with matches as (
    select p.*, h.slug as h_slug, h.name as h_name
    from public.perfumes p
    join public.houses h on h.id = p.house_id
    where (house is null or h.slug = house)
      and (search_perfumes.concentration is null or p.concentration = search_perfumes.concentration)
      and (accord is null or exists (
        select 1 from (
          select a.family from public.perfume_accords a
          where a.perfume_id = p.id order by a.strength desc limit 3
        ) t where t.family = accord))
      and (coalesce(trim(q), '') = '' or p.name operator(extensions.%>) q or p.name ilike '%' || q || '%'
        or h.name ilike '%' || q || '%'
        or exists (
          select 1 from public.perfume_notes pn join public.notes n on n.id = pn.note_id
          where pn.perfume_id = p.id and n.name ilike '%' || q || '%'))
  )
  select m.slug, m.name, m.h_slug, m.h_name, m.launch_year, m.concentration, m.image_path,
    m.rating, m.rating_votes,
    coalesce((select jsonb_agg(jsonb_build_object('family', a.family, 'strength', a.strength) order by a.strength desc)
      from public.perfume_accords a where a.perfume_id = m.id), '[]'::jsonb),
    count(*) over ()
  from matches m
  order by
    case when sort = 'name' then m.name end asc,
    case when sort = 'newest' then m.launch_year end desc nulls last,
    case when coalesce(trim(q), '') <> '' and sort = 'popular'
      then extensions.word_similarity(q, m.name) + extensions.similarity(m.name, q) end desc nulls last,
    m.rating_votes desc, m.name
  limit least(page_size, 60) offset greatest(page - 1, 0) * least(page_size, 60);
$$;

grant execute on function public.search_perfumes to anon, authenticated;
