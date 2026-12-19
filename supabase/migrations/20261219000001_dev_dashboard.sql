-- Dev dashboard: image reports, and room for note images.

-- ---------- note images ----------
-- Path in the public "notes" storage bucket, e.g. sicilian-lemon.webp. Empty until note art exists.
alter table public.notes add column image_path text;

insert into storage.buckets (id, name, public)
values ('notes', 'notes', true)
on conflict (id) do nothing;

-- ---------- image reports ----------
-- Someone with dev access flags a bottle or note image as broken, wrong or poor.
-- Keyed by slug, not id, so a report survives a catalogue reload. Written and read
-- only by the server with the service role: no policies for anon or authenticated.
create table public.image_reports (
  id bigint generated always as identity primary key,
  subject text not null check (subject in ('bottle', 'note')),
  slug text not null,
  problem text not null check (problem in ('broken', 'wrong', 'poor', 'other')),
  comment text check (char_length(comment) <= 500),
  image_url text,                        -- the image as it was when reported
  reported_by text,                      -- email, or "local" under next dev
  status text not null default 'open' check (status in ('open', 'fixed', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index image_reports_open_idx on public.image_reports (status, created_at desc);
create index image_reports_subject_idx on public.image_reports (subject, slug);

alter table public.image_reports enable row level security;
grant select, insert, update, delete on public.image_reports to service_role;
