-- Five ids are a best and worst: the first is the best, the last the worst, the
-- three others are not ordered.
alter table public.matches
  drop constraint matches_ranking_check,
  add constraint matches_ranking_check check (cardinality(ranking) in (2, 3, 5));
