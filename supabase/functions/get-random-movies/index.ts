// Supabase Edge Function to get random movies from Trakt.tv
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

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
    
    if (!TRAKT_CLIENT_ID || !TMDB_API_KEY) {
      throw new Error("Missing API credentials");
    }
    
    const { username } = await req.json();
    
    if (!username) {
      throw new Error("Username is required");
    }
    
    // Fetch watched movies from Trakt.tv
    const traktResponse = await fetch(
      `https://api.trakt.tv/users/${username}/watched/movies`,
      {
        headers: {
          "Content-Type": "application/json",
          "trakt-api-version": "2",
          "trakt-api-key": TRAKT_CLIENT_ID
        }
      }
    );
    
    if (!traktResponse.ok) {
      throw new Error(`Trakt API error: ${traktResponse.statusText}`);
    }
    
    const watchedMovies = await traktResponse.json();
    
    // Filter and prepare movies
    const validMovies = watchedMovies
      .filter((item: any) => 
        item.movie?.ids?.trakt && 
        item.movie.title && 
        item.movie.year && 
        item.movie.ids.tmdb // Ensure TMDB ID exists
      )
      .map((item: any) => ({
        trakt_id: item.movie.ids.trakt,
        title: item.movie.title,
        year: item.movie.year,
        poster_url: null,
        tmdb_id: item.movie.ids.tmdb,
        imdb_id: item.movie.ids.imdb
      }));
    
    if (validMovies.length < 2) {
      throw new Error("Not enough movies in watch history");
    }
    
    // Randomly select two movies
    const shuffled = validMovies.sort(() => Math.random() - 0.5);
    const selectedMovies = shuffled.slice(0, 2);
    
    // Fetch poster URLs for selected movies
    const moviesWithPosters = await Promise.all(
      selectedMovies.map(async (movie) => {
        if (movie.tmdb_id) {
          try {
            const tmdbResponse = await fetch(
              `https://api.themoviedb.org/3/movie/${movie.tmdb_id}?api_key=${TMDB_API_KEY}`
            );
            
            if (tmdbResponse.ok) {
              const tmdbData = await tmdbResponse.json();
              if (tmdbData.poster_path) {
                movie.poster_url = `${TMDB_IMAGE_BASE_URL}${tmdbData.poster_path}`;
              }
            }
          } catch (error) {
            console.error(`Error fetching TMDB data for movie ${movie.title}:`, error);
          }
        }
        return movie;
      })
    );
    
    return new Response(
      JSON.stringify(moviesWithPosters),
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