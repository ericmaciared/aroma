-- Anonymous daily counts, for trends: what is viewed, searched for and saved.
-- One row per day, event and subject. Nothing here says who did it.
create table public.usage_daily (
  day date not null default (now() at time zone 'utc')::date,
  event text not null check (event in ('view', 'save', 'search', 'search_empty')),
  subject text not null check (char_length(subject) between 1 and 200),  -- a perfume's slug, or the words searched
  count integer not null default 1 check (count > 0),
  primary key (day, event, subject)
);
create index usage_daily_event_idx on public.usage_daily (event, day desc);

-- Read and written only by the server with the service role: no policies for anon or authenticated.
alter table public.usage_daily enable row level security;
revoke all on public.usage_daily from anon, authenticated;
grant select, insert, update, delete on public.usage_daily to service_role;

-- Adds one in a single statement, so visits at the same moment all count.
create function public.count_usage(p_event text, p_subject text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.usage_daily (event, subject) values (p_event, p_subject)
  on conflict (day, event, subject) do update set count = public.usage_daily.count + 1;
$$;
revoke execute on function public.count_usage(text, text) from public, anon, authenticated;
grant execute on function public.count_usage(text, text) to service_role;
