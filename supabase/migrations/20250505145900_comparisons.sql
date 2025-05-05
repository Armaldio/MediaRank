-- Migration script for creating the 'comparisons' table

-- 1. Create the 'comparisons' table
CREATE TABLE public.comparisons (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    winner_id integer NOT NULL, -- Assuming this corresponds to Movie['ids']['trakt']
    loser_id integer NOT NULL,  -- Assuming this corresponds to Movie['ids']['trakt']
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Add comments to columns for clarity
COMMENT ON COLUMN public.comparisons.user_id IS 'User who made the comparison';
COMMENT ON COLUMN public.comparisons.winner_id IS 'Trakt ID of the winning movie';
COMMENT ON COLUMN public.comparisons.loser_id IS 'Trakt ID of the losing movie';
COMMENT ON COLUMN public.comparisons.created_at IS 'Timestamp when the comparison was recorded';

-- 3. Create indexes for performance
-- Index for fetching user-specific comparisons and stats
CREATE INDEX idx_comparisons_user_id ON public.comparisons(user_id);

-- Index for sorting comparisons chronologically (used in ranking calculation)
CREATE INDEX idx_comparisons_created_at ON public.comparisons(created_at);

-- Optional: Indexes on movie IDs if needed for specific queries later
-- CREATE INDEX idx_comparisons_winner_id ON public.comparisons(winner_id);
-- CREATE INDEX idx_comparisons_loser_id ON public.comparisons(loser_id);

-- 4. Enable Row Level Security (RLS) on the table
ALTER TABLE public.comparisons ENABLE ROW LEVEL SECURITY;

-- 5. Create RLS policies
-- Policy: Allow users to insert their own comparisons
CREATE POLICY "Allow users to insert their own comparisons"
ON public.comparisons
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow users to select their own comparisons (for stats, history)
CREATE POLICY "Allow users to select their own comparisons"
ON public.comparisons
FOR SELECT
USING (auth.uid() = user_id);

-- Policy: Allow authenticated users to select all comparisons (for global ranking calculation)
-- Note: This allows any logged-in user to read all comparison data.
-- Adjust if ranking should be user-specific or if public access is desired.
CREATE POLICY "Allow authenticated users to select all comparisons for ranking"
ON public.comparisons
FOR SELECT
USING (auth.role() = 'authenticated');

-- Grant usage permissions for the table to authenticated users
-- (Supabase handles basic SELECT/INSERT/UPDATE/DELETE grants based on RLS)
-- GRANT SELECT, INSERT ON TABLE public.comparisons TO authenticated; -- Usually managed by Supabase roles

-- Grant usage on the public schema if not already granted
-- GRANT USAGE ON SCHEMA public TO authenticated; -- Usually managed by Supabase roles

