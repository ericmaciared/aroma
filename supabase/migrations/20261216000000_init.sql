-- Scent atlas: initial schema. Catalogue tables are public to read and written
-- only with the service role (scraping and editor tools). Social tables are
-- public to read and written only by their owner.

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text check (char_length(display_name) <= 60),
  bio text check (char_length(bio) <= 280),
  avatar_url text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- catalogue ----------
create type public.house_kind as enum ('niche', 'designer', 'indie', 'celebrity', 'other');
create type public.note_position as enum ('top', 'heart', 'base');
create type public.accord_family as enum (
  'citrus', 'green', 'aquatic', 'white_floral', 'rose', 'powdery', 'fruity',
  'gourmand', 'spicy', 'woody', 'amber', 'smoky_leather', 'musky', 'aromatic'
);

create table public.houses (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  kind public.house_kind not null default 'niche',
  country_code text,
  website text
);

create table public.perfumers (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null
);

create table public.perfumes (
  id bigint generated always as identity primary key,
  slug text not null unique,
  house_id bigint not null references public.houses (id),
  name text not null,
  launch_year smallint,
  concentration text,
  tagline text,
  description text,
  longevity_hours numeric(4, 1),
  sillage smallint check (sillage between 1 and 4),
  status text not null default 'current' check (status in ('current', 'reformulated', 'discontinued')),
  portrait_seed integer not null default floor(random() * 1000000),
  mood_words text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.perfume_perfumers (
  perfume_id bigint references public.perfumes (id) on delete cascade,
  perfumer_id bigint references public.perfumers (id) on delete cascade,
  primary key (perfume_id, perfumer_id)
);

create table public.notes (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  family public.accord_family
);

create table public.perfume_notes (
  perfume_id bigint references public.perfumes (id) on delete cascade,
  note_id bigint references public.notes (id) on delete cascade,
  position public.note_position not null,
  sort smallint not null default 0,
  primary key (perfume_id, note_id, position)
);

create table public.perfume_accords (
  perfume_id bigint references public.perfumes (id) on delete cascade,
  family public.accord_family not null,
  strength smallint not null check (strength between 0 and 100),
  primary key (perfume_id, family)
);

create table public.shops (
  id bigint generated always as identity primary key,
  name text not null,
  country_code text not null,
  website text
);

create table public.offers (
  id bigint generated always as identity primary key,
  perfume_id bigint not null references public.perfumes (id) on delete cascade,
  shop_id bigint not null references public.shops (id) on delete cascade,
  size_ml smallint not null,
  price numeric(10, 2) not null,
  currency text not null,
  url text not null,
  checked_at timestamptz not null default now()
);
create index on public.offers (perfume_id);

-- ---------- social ----------
create table public.follows (
  follower_id uuid references public.profiles (id) on delete cascade,
  following_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index on public.follows (following_id);

create table public.likes (
  user_id uuid references public.profiles (id) on delete cascade,
  perfume_id bigint references public.perfumes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, perfume_id)
);

create table public.collection_items (
  user_id uuid references public.profiles (id) on delete cascade,
  perfume_id bigint references public.perfumes (id) on delete cascade,
  status text not null check (status in ('have', 'had', 'want', 'sampled')),
  created_at timestamptz not null default now(),
  primary key (user_id, perfume_id)
);

create table public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  perfume_id bigint not null references public.perfumes (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text check (char_length(body) <= 5000),
  longevity_vote smallint check (longevity_vote between 1 and 5),
  sillage_vote smallint check (sillage_vote between 1 and 4),
  season_votes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, perfume_id)
);
create index on public.reviews (perfume_id);

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.houses enable row level security;
alter table public.perfumers enable row level security;
alter table public.perfumes enable row level security;
alter table public.perfume_perfumers enable row level security;
alter table public.notes enable row level security;
alter table public.perfume_notes enable row level security;
alter table public.perfume_accords enable row level security;
alter table public.shops enable row level security;
alter table public.offers enable row level security;
alter table public.follows enable row level security;
alter table public.likes enable row level security;
alter table public.collection_items enable row level security;
alter table public.reviews enable row level security;

-- Everyone can read the catalogue and public social data.
create policy "public read" on public.profiles for select using (true);
create policy "public read" on public.houses for select using (true);
create policy "public read" on public.perfumers for select using (true);
create policy "public read" on public.perfumes for select using (true);
create policy "public read" on public.perfume_perfumers for select using (true);
create policy "public read" on public.notes for select using (true);
create policy "public read" on public.perfume_notes for select using (true);
create policy "public read" on public.perfume_accords for select using (true);
create policy "public read" on public.shops for select using (true);
create policy "public read" on public.offers for select using (true);
create policy "public read" on public.follows for select using (true);
create policy "public read" on public.likes for select using (true);
create policy "public read" on public.collection_items for select using (true);
create policy "public read" on public.reviews for select using (true);

-- Owners write their own rows.
create policy "own profile" on public.profiles for update
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "follow as self" on public.follows for insert with check ((select auth.uid()) = follower_id);
create policy "unfollow as self" on public.follows for delete using ((select auth.uid()) = follower_id);

create policy "own likes" on public.likes for insert with check ((select auth.uid()) = user_id);
create policy "own unlikes" on public.likes for delete using ((select auth.uid()) = user_id);

create policy "own collection insert" on public.collection_items for insert with check ((select auth.uid()) = user_id);
create policy "own collection update" on public.collection_items for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own collection delete" on public.collection_items for delete using ((select auth.uid()) = user_id);

create policy "own review insert" on public.reviews for insert with check ((select auth.uid()) = user_id);
create policy "own review update" on public.reviews for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own review delete" on public.reviews for delete using ((select auth.uid()) = user_id);
