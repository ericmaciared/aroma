-- Profiles and collections are private until Aroma has public profile pages: each person reads only their own.
-- They were readable by anyone with the site's public key. Writing is unchanged: already owner only.
drop policy if exists "public read" on public.profiles;
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "public read" on public.collection_items;
drop policy if exists "own collection read" on public.collection_items;
create policy "own collection read" on public.collection_items for select to authenticated
  using ((select auth.uid()) = user_id);

-- Visitors who aren't signed in have no reason to reach these tables at all.
revoke select on public.profiles, public.collection_items from anon;

-- New profiles start without a name. It used to be copied from Google, which could show a real name nobody chose to show.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;
