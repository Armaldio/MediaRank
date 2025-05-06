// supabase/functions/trakt-callback/index.ts

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.39.3";
import { corsHeaders } from "../_shared/cors.ts";
import { importKey, encrypt } from "../_shared/encryption.ts";
import { getUserIdFromToken } from "../_shared/utils.ts";

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    // --- Environment Variables ---
    const TRAKT_CLIENT_ID = Deno.env.get("TRAKT_CLIENT_ID");
    const TRAKT_CLIENT_SECRET = Deno.env.get("TRAKT_CLIENT_SECRET");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY"); // Use anon key for auth check
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    // const TOKEN_ENCRYPTION_KEY_STRING = Deno.env.get("TOKEN_ENCRYPTION_KEY");
    const SITE_URL = Deno.env.get("SITE_URL"); // Your frontend app's base URL

    // --- Validate Environment Variables ---
    if (!TRAKT_CLIENT_ID) {
      console.error("Missing environment variable: TRAKT_CLIENT_ID");
      throw new Error("Server configuration error: Missing TRAKT_CLIENT_ID.");
    }
    if (!TRAKT_CLIENT_SECRET) {
      console.error("Missing environment variable: TRAKT_CLIENT_SECRET");
      throw new Error(
        "Server configuration error: Missing TRAKT_CLIENT_SECRET."
      );
    }
    if (!SUPABASE_URL) {
      console.error("Missing environment variable: SUPABASE_URL");
      throw new Error("Server configuration error: Missing SUPABASE_URL.");
    }
    if (!SUPABASE_ANON_KEY) {
      // Still needed for the initial client
      console.error("Missing environment variable: SUPABASE_ANON_KEY");
      throw new Error("Server configuration error: Missing SUPABASE_ANON_KEY.");
    }
    if (!SUPABASE_SERVICE_ROLE_KEY) {
      console.error("Missing environment variable: SUPABASE_SERVICE_ROLE_KEY");
      throw new Error(
        "Server configuration error: Missing SUPABASE_SERVICE_ROLE_KEY."
      );
    }
    // if (!TOKEN_ENCRYPTION_KEY_STRING) {
    //   console.error("Missing environment variable: TOKEN_ENCRYPTION_KEY");
    //   throw new Error(
    //     "Server configuration error: Missing TOKEN_ENCRYPTION_KEY."
    //   );
    // }
    if (!SITE_URL) {
      console.error("Missing environment variable: SITE_URL");
      throw new Error("Server configuration error: Missing SITE_URL.");
    }
    const REDIRECT_URI = `${SITE_URL}/auth/callback`;

    console.log('REDIRECT_URI', REDIRECT_URI)

    // --- Initialize Supabase Clients ---
    // Client for user auth check
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    // Admin client for database updates
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // --- Get User ID ---
    const userId = await getUserIdFromToken(supabase, req);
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

    // --- Parse Request Body ---
    let code: string | null = null;
    let state: string | null = null;
    let savedState: string | null = null;
    try {
      const body = await req.json();
      code = body.code;
      state = body.state;
      savedState = body.savedState;
    } catch (e) {
      return new Response(
        JSON.stringify({ success: false, message: "Invalid request body." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!code || !state || !savedState) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Missing 'code', 'state', or 'savedState' in request body.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // --- Validate State ---
    if (state !== savedState) {
      console.error("OAuth state mismatch:", {
        received: state,
        expected: savedState,
      });
      return new Response(
        JSON.stringify({
          success: false,
          message: "Invalid OAuth state. Potential CSRF attack.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // --- Exchange Code for Tokens ---
    const tokenUrl = "https://api.trakt.tv/oauth/token";
    const tokenParams = new URLSearchParams({
      code: code,
      client_id: TRAKT_CLIENT_ID,
      client_secret: TRAKT_CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    });

    const tokenResponse = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams.toString(),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error(
        `Trakt token exchange error: Status ${tokenResponse.status}, Response: ${errorText}`
      );
      throw new Error(
        `Failed to exchange Trakt code for token: ${tokenResponse.status}`
      );
    }

    const tokenData = await tokenResponse.json();
    const { access_token, refresh_token, created_at, expires_in } = tokenData;

    // // --- Encrypt Tokens ---
    // const encryptionKey = await importKey(TOKEN_ENCRYPTION_KEY_STRING);
    // const { encryptedData: encryptedAccessToken, iv: accessTokenIv } =
    //   await encrypt(access_token, encryptionKey);
    // const { encryptedData: encryptedRefreshToken, iv: refreshTokenIv } =
    //   await encrypt(refresh_token, encryptionKey);

    // --- Store Encrypted Tokens in Supabase ---
    // Adjust table ('user_preferences') and column names if different in your schema
    const { error: updateError } = await supabaseAdmin
      .from("user_preferences") // Or your user profile/settings table
      .update({
        trakt_access_token: access_token,
        trakt_refresh_token: refresh_token,
        // trakt_access_token: encryptedAccessToken,
        // trakt_access_token_iv: accessTokenIv,
        // trakt_refresh_token: encryptedRefreshToken,
        // trakt_refresh_token_iv: refreshTokenIv,
        trakt_token_created_at: new Date(created_at * 1000).toISOString(),
        trakt_token_expires_in: expires_in,
        trakt_linked_at: new Date().toISOString(), // Optional: track when linked
      })
      .eq("user_id", userId); // Ensure this matches the primary key or unique constraint for users

    if (updateError) {
      console.error("Supabase update error storing Trakt tokens:", updateError);
      throw new Error(`Failed to store Trakt tokens: ${updateError.message}`);
    }

    // --- Success Response ---
    return new Response(
      JSON.stringify({
        success: true,
        message: "Trakt account connected successfully.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Trakt callback function error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: `Internal Server Error: ${error.message}`,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
