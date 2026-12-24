-- A duel can end with both titles level.
alter table public.matches add column tie boolean not null default false;
