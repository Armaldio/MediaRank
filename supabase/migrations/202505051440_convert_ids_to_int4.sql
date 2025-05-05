-- Convert winner_id and loser_id columns in the comparisons table to integer type

-- Alter the winner_id column
ALTER TABLE public.comparisons
ALTER COLUMN winner_id TYPE INT4
USING winner_id::integer;

-- Alter the loser_id column
ALTER TABLE public.comparisons
ALTER COLUMN loser_id TYPE INT4
USING loser_id::integer;

-- Optional: Add comments to the columns if desired
COMMENT ON COLUMN public.comparisons.winner_id IS 'Foreign key referencing the winning movie (e.g., Trakt ID)';
COMMENT ON COLUMN public.comparisons.loser_id IS 'Foreign key referencing the losing movie (e.g., Trakt ID)';
