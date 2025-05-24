// Supabase Edge Function to get random movies from Trakt.tv
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    const TRAKT_CLIENT_ID = Deno.env.get("TRAKT_CLIENT_ID");
    const TMDB_API_KEY = Deno.env.get("TMDB_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");

    if (!TRAKT_CLIENT_ID || !TMDB_API_KEY || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw new Error("Missing API credentials or Supabase configuration");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { username } = await req.json();

    if (!username) {
      throw new Error("Username is required");
    }

    // Fetch watched movies from Trakt.tv
    const traktWatchedResponse = await fetch(
      `https://api.trakt.tv/users/${username}/watched/movies`,
      {
        headers: {
          "Content-Type": "application/json",
          "trakt-api-version": "2",
          "trakt-api-key": TRAKT_CLIENT_ID,
        },
      }
    );

    if (!traktWatchedResponse.ok) {
      throw new Error(`Trakt API error (watched): ${traktWatchedResponse.statusText}`);
    }

    const watchedMoviesTrakt = await traktWatchedResponse.json();

    // Fetch rated movies from Trakt.tv
    const traktRatingsResponse = await fetch(
      `https://api.trakt.tv/users/${username}/ratings/movies`,
      {
        headers: {
          "Content-Type": "application/json",
          "trakt-api-version": "2",
          "trakt-api-key": TRAKT_CLIENT_ID,
        },
      }
    );

    if (!traktRatingsResponse.ok) {
      throw new Error(`Trakt API error (ratings): ${traktRatingsResponse.statusText}`);
    }
    const ratedMoviesTrakt = await traktRatingsResponse.json();
    const movieRatingsMap = new Map(
      ratedMoviesTrakt.map((rating: any) => [
        rating.movie.ids.trakt,
        { user_rating: rating.rating, rated_at: rating.rated_at },
      ])
    );

    // Filter and prepare movies
    let validMovies = watchedMoviesTrakt
      .filter(
        (item: any) =>
          item.movie?.ids?.trakt &&
          item.movie.title &&
          item.movie.year &&
          item.movie.ids.tmdb // Ensure TMDB ID exists
      )
      .map((item: any) => {
        const ratingInfo = movieRatingsMap.get(item.movie.ids.trakt);
        return {
          trakt_id: item.movie.ids.trakt,
          title: item.movie.title,
          year: item.movie.year,
          poster_url: null,
          tmdb_id: item.movie.ids.tmdb,
          imdb_id: item.movie.ids.imdb,
          user_rating: ratingInfo?.user_rating || null,
          rated_at: ratingInfo?.rated_at || null,
          rank: null, // Placeholder for Supabase rank
        };
      });

    if (validMovies.length === 0) {
      // No need to proceed if no valid movies initially
      return new Response(
        JSON.stringify([]), // Return empty array or appropriate message
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
    
    if (validMovies.length < 2 && watchedMoviesTrakt.length >=2) {
        // This case should ideally not happen if Trakt data is consistent
        // but as a fallback, we can use movies without ratings if absolutely necessary
        // or throw an error as before. For now, let's allow it to proceed
        // and the selection logic later can handle cases with missing ratings.
        console.warn("Proceeding with movies that might be missing rating details.");
    } else if (watchedMoviesTrakt.length < 2) {
        throw new Error("Not enough movies in watch history to select a pair.");
    }


    // Fetch movie rankings from Supabase
    const movieTraktIds = validMovies.map((movie: any) => movie.trakt_id);
    if (movieTraktIds.length > 0) {
      const { data: rankings, error: dbError } = await supabase
        .from("movie_rankings")
        .select("movie_trakt_id, rank")
        .in("movie_trakt_id", movieTraktIds);

      if (dbError) {
        console.error("Supabase DB error:", dbError);
        // Decide if this is a critical error or if we can proceed without rankings
        // For now, let's log and proceed. The movies will have null rank.
      } else if (rankings) {
        const rankingsMap = new Map(
          rankings.map((r: any) => [r.movie_trakt_id, r.rank])
        );
        validMovies = validMovies.map((movie: any) => ({
          ...movie,
          rank: rankingsMap.get(movie.trakt_id) || null,
        }));
      }
    }
    
    // Sort movies based on new criteria
    validMovies.sort((a, b) => {
      // 1. Sort by rated_at (descending)
      // Movies with rated_at come before those without (nulls last for rated_at)
      if (a.rated_at && !b.rated_at) return -1;
      if (!a.rated_at && b.rated_at) return 1;
      if (a.rated_at && b.rated_at) {
        // Both have rated_at, compare dates
        const dateA = new Date(a.rated_at).getTime();
        const dateB = new Date(b.rated_at).getTime();
        if (dateA > dateB) return -1; // More recent date comes first
        if (dateA < dateB) return 1;
      }
      // If rated_at is the same (or both null), proceed to next criterion

      // 2. Prioritize unranked movies (rank === null comes first)
      if (a.rank === null && b.rank !== null) return -1;
      if (a.rank !== null && b.rank === null) return 1;
      // If rank status is the same (both unranked or both ranked), proceed

      // 3. Sort by user_rating (descending, nulls last for user_rating)
      // Movies with user_rating come before those without
      if (a.user_rating !== null && b.user_rating === null) return -1;
      if (a.user_rating === null && b.user_rating !== null) return 1;
      if (a.user_rating !== null && b.user_rating !== null) {
        // Both have user_rating, compare values
        if (a.user_rating > b.user_rating) return -1; // Higher rating comes first
        if (a.user_rating < b.user_rating) return 1;
      }
      // If user_ratings are the same (or both null), they are considered equal for this sort pass

      // 4. Other movies / stability
      return 0; // Keep original order if all criteria are equal
    });

    const selectedMovies = validMovies.slice(0, 2);
    
    // Ensure we have at least two movies to show, otherwise it might indicate an issue or empty list
    if (selectedMovies.length < 2 && validMovies.length > 0) {
      // This case implies validMovies had 1 element, or sort somehow failed (unlikely)
      // Or, if validMovies was empty, selectedMovies is empty.
      // If validMovies had 1, selectedMovies has 1. Client should handle this.
      // No special error here, but good to be aware. The previous check for 
      // `watchedMoviesTrakt.length < 2` should catch most "not enough movies" scenarios.
    }


    // Fetch poster URLs for selected movies
    const moviesWithPostersAndDetails = await Promise.all(
      selectedMovies.map(async (movie) => {
        let posterUrl = null;
        if (movie.tmdb_id) {
          try {
            const tmdbResponse = await fetch(
              `https://api.themoviedb.org/3/movie/${movie.tmdb_id}?api_key=${TMDB_API_KEY}`
            );
            if (tmdbResponse.ok) {
              const tmdbData = await tmdbResponse.json();
              if (tmdbData.poster_path) {
                posterUrl = `${TMDB_IMAGE_BASE_URL}${tmdbData.poster_path}`;
              }
            }
          } catch (error) {
            console.error(`Error fetching TMDB data for movie ${movie.title}:`, error);
          }
        }
        return { ...movie, poster_url: posterUrl };
      })
    );

    return new Response(
      JSON.stringify(moviesWithPostersAndDetails),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error fetching random movies:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        message: error.message || "Failed to fetch random movies" 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});