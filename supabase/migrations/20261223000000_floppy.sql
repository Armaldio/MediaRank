-- Floppy replaces Trakt. The Trakt columns and the old `comparisons` table
-- (keyed by Trakt ids) are left in place so that no data is destroyed.
alter table public.user_preferences add column floppy_url text;
alter table public.user_preferences add column floppy_token text;

create table public.matches (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Floppy item ids, best first.
  ranking text[] not null check (cardinality(ranking) between 2 and 3),
  created_at timestamptz not null default now()
);

create index matches_user_created_idx on public.matches (user_id, created_at);

alter table public.matches enable row level security;

create policy "Users read their own matches" on public.matches
  for select to authenticated using (auth.uid() = user_id);
create policy "Users add their own matches" on public.matches
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Users delete their own matches" on public.matches
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, delete on public.matches to authenticated;
