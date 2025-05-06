// Supabase Edge Function to sync Trakt.tv watch history
import { createClient } from "npm:@supabase/supabase-js@2.39.3";
import { Database } from "../../database.types.ts"; // Assuming you have generated types
import { corsHeaders } from "../_shared/cors.ts";
import { getUserIdFromToken } from "../_shared/utils.ts";

const BATCH_SIZE = 50; // Process movies in batches of 50

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    // Get Trakt API credentials from environment variables
    const TRAKT_CLIENT_ID = Deno.env.get("TRAKT_CLIENT_ID");
    const TRAKT_CLIENT_SECRET = Deno.env.get("TRAKT_CLIENT_SECRET"); // Add this env var
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    const SITE_URL = Deno.env.get("SITE_URL"); // Your frontend app's base URL

    const REDIRECT_URI = `${SITE_URL}/auth/callback`;

    // Validate environment variables
    if (
      !TRAKT_CLIENT_ID ||
      !TRAKT_CLIENT_SECRET ||
      !REDIRECT_URI ||
      !SUPABASE_URL ||
      !SUPABASE_SERVICE_ROLE_KEY ||
      !SUPABASE_ANON_KEY
    ) {
      throw new Error("Missing required environment variables");
    }

    // --- Initialize Supabase Clients ---
    // Client for user auth check
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    // Admin client for database updates
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    console.log('a')

    const userId = await getUserIdFromToken(supabase, req);
    console.log('userId', userId)
    if (!userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Unauthorized: Invalid user session.",
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log('b')

    console.log('userId', userId)

    // Fetch user's profile to get Trakt tokens
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("user_preferences")
      .select("trakt_access_token, trakt_refresh_token")
      .eq("user_id", userId)
      .single();

      console.log('profile', profile)
      console.log('profileError', profileError)

    if (
      profileError ||
      !profile ||
      !profile.trakt_access_token ||
      !profile.trakt_refresh_token
    ) {
      console.error("Profile fetch error or missing tokens:", profileError);
      return new Response(
        JSON.stringify({
          success: false,
          message:
            "Failed to retrieve Trakt tokens for the user. Please connect Trakt.tv account.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let accessToken = profile.trakt_access_token;
    let refreshToken = profile.trakt_refresh_token;

    console.log('c')

    // --- Function to fetch watched movies (allows retrying after token refresh) ---
    const fetchWatchedMovies = async () => {
      // Fetch watched movies from Trakt.tv
      const traktResponse = await fetch(
        `https://api.trakt.tv/sync/watched/movies?extended=full,images`,
        {
          headers: {
            "Content-Type": "application/json",
            "trakt-api-version": "2",
            "trakt-api-key": TRAKT_CLIENT_ID,
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      return traktResponse;
    };
    // --- End of fetchWatchedMovies function ---
    // --- Function to fetch ratings of movies (allows retrying after token refresh) ---
    const fetchRatingsMovies = async () => {
      // Fetch watched movies from Trakt.tv
      const traktResponse = await fetch(
        `https://api.trakt.tv/sync/ratings/movies?extended=full,images&languages=fr`,
        {
          headers: {
            "Content-Type": "application/json",
            "trakt-api-version": "2",
            "trakt-api-key": TRAKT_CLIENT_ID,
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      return traktResponse;
    };
    // --- End of fetchWatchedMovies function ---

    let traktResponse = await fetchWatchedMovies();
    let traktRatingsResponse = await fetchRatingsMovies();

    console.log('traktResponse', traktResponse)

    console.log('d')

    // Handle token expiration and refresh
    if (traktResponse.status === 401) {
      console.log(
        "Trakt access token expired or invalid. Attempting refresh..."
      );

      const refreshResponse = await fetch("https://api.trakt.tv/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          refresh_token: refreshToken,
          client_id: TRAKT_CLIENT_ID,
          client_secret: TRAKT_CLIENT_SECRET,
          redirect_uri: REDIRECT_URI,
          grant_type: "refresh_token",
        }),
      });

      if (!refreshResponse.ok) {
        const errorText = await refreshResponse.text();
        console.error(
          `Trakt token refresh failed: Status ${refreshResponse.status}, Response: ${errorText}`
        );
        return new Response(
          JSON.stringify({
            success: false,
            message:
              "Failed to refresh Trakt token. Please reconnect Trakt.tv.",
          }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      const newTokens = await refreshResponse.json();
      accessToken = newTokens.access_token;
      refreshToken = newTokens.refresh_token; // Trakt usually sends a new refresh token

      // Update tokens in Supabase (use service role key for this background task)
      const adminSupabase = createClient<Database>(
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY
      ); // Use service key client
      const { error: updateError } = await adminSupabase
        .from("user_preferences")
        .update({
          trakt_access_token: accessToken,
          trakt_refresh_token: refreshToken,
          trakt_token_expires_at: new Date(
            Date.now() + newTokens.expires_in * 1000
          ).toISOString(),
        })
        .eq("user_id", userId);

      if (updateError) {
        console.error(
          "Failed to update Trakt tokens in database:",
          updateError
        );
        // Proceed with the sync anyway, but log the error
      } else {
        console.log(
          "Successfully refreshed and updated Trakt tokens for user:",
          userId
        );
      }

      // Retry fetching watched movies with the new token
      traktResponse = await fetchWatchedMovies(accessToken);
    }

    // Handle final Trakt API response after potential refresh
    if (!traktResponse.ok) {
      const errorText = await traktResponse.text();
      console.error(
        `Trakt API error after potential refresh: Status ${traktResponse.status}, Response: ${errorText}`
      );
      return new Response(
        JSON.stringify({
          success: false,
          message: `Failed to fetch data from Trakt.tv: ${traktResponse.status} ${errorText}`,
        }),
        {
          status: traktResponse.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const watchedMovies = await traktResponse.json();
    const ratings = await traktRatingsResponse.json();
    const errors: any[] = []

    // Complete success
    return new Response(
      JSON.stringify({
        success: true,
        message: `Successfully synced ${watchedMovies.length} new movies from Trakt.tv`,
        count: watchedMovies.length,
        movies: ratings,
        // ratings,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error syncing Trakt.tv data:", error);

    return new Response(
      JSON.stringify({
        success: false,
        message: `Failed to sync Trakt.tv data: ${error.message}`,
        error: error.toString(),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
