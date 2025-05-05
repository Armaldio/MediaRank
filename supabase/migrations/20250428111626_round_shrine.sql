/*
  # Create initial schema for Movie Ranking Application
  
  1. New Tables
    - `movies`: Stores movie metadata and ratings
    - `comparisons`: Records user comparisons between movies
    - `user_preferences`: Stores user settings including Trakt.tv credentials
  
  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to access their own data
    
  3. Functions
    - `get_movies_for_comparison`: Gets movies for comparison, prioritizing unranked movies
    - `increment_comparison_count`: Increments the comparison count for a movie
*/

-- Movies table
CREATE TABLE IF NOT EXISTS movies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  year INTEGER NOT NULL,
  poster_url TEXT,
  trakt_id INTEGER UNIQUE NOT NULL,
  tmdb_id INTEGER,
  imdb_id TEXT,
  mu FLOAT NOT NULL DEFAULT 25.0,
  sigma FLOAT NOT NULL DEFAULT 8.333,
  rating FLOAT NOT NULL DEFAULT 0.0,
  comparison_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Comparisons table to track user rankings
CREATE TABLE IF NOT EXISTS comparisons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  winner_id UUID NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  loser_id UUID NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- User preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trakt_username TEXT,
  theme TEXT NOT NULL DEFAULT 'dark',
  last_sync_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Function to get movies for comparison, prioritizing movies with fewer comparisons
CREATE OR REPLACE FUNCTION get_movies_for_comparison(user_id UUID)
RETURNS SETOF movies AS $$
BEGIN
  RETURN QUERY
    SELECT m.*
    FROM movies m
    ORDER BY m.comparison_count ASC, random()
    LIMIT 2;
END;
$$ LANGUAGE plpgsql;

-- Function to increment comparison count
CREATE OR REPLACE FUNCTION increment_comparison_count(movie_id UUID)
RETURNS INTEGER AS $$
DECLARE
  new_count INTEGER;
BEGIN
  UPDATE movies
  SET comparison_count = comparison_count + 1
  WHERE id = movie_id
  RETURNING comparison_count INTO new_count;
  
  RETURN new_count;
END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security
ALTER TABLE movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Policies for movies
CREATE POLICY "Movies are viewable by all authenticated users"
  ON movies FOR SELECT
  TO authenticated
  USING (true);

-- Policies for comparisons
CREATE POLICY "Users can insert their own comparisons"
  ON comparisons FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own comparisons"
  ON comparisons FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policies for user preferences
CREATE POLICY "Users can view their own preferences"
  ON user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own preferences"
  ON user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own preferences"
  ON user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);