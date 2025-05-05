// Supabase Edge Function to export user rankings
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    // Create Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Get user ID from query parameters
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");
    
    if (!userId) {
      throw new Error("User ID is required");
    }
    
    // Get user's rankings
    const { data: movies, error: moviesError } = await supabase
      .from("movies")
      .select("*")
      .order("rating", { ascending: false });
    
    if (moviesError) {
      throw new Error(`Failed to fetch rankings: ${moviesError.message}`);
    }
    
    // Get user's comparison history
    const { data: comparisons, error: comparisonsError } = await supabase
      .from("comparisons")
      .select(`
        id, created_at,
        winner:winner_id(title, year),
        loser:loser_id(title, year)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (comparisonsError) {
      throw new Error(`Failed to fetch comparisons: ${comparisonsError.message}`);
    }
    
    // Generate CSV for rankings
    let rankingsCsv = "Rank,Title,Year,Rating\n";
    movies.forEach((movie, index) => {
      rankingsCsv += `${index + 1},"${movie.title}",${movie.year},${movie.rating.toFixed(2)}\n`;
    });
    
    // Generate CSV for comparisons
    let comparisonsCsv = "Date,Winner,Winner Year,Loser,Loser Year\n";
    comparisons.forEach((comp) => {
      const date = new Date(comp.created_at).toISOString().split("T")[0];
      comparisonsCsv += `${date},"${comp.winner.title}",${comp.winner.year},"${comp.loser.title}",${comp.loser.year}\n`;
    });
    
    // Combine both CSVs with headers
    const fullCsv = 
      "# MOVIE RANKINGS\n\n" +
      rankingsCsv +
      "\n\n# COMPARISON HISTORY\n\n" +
      comparisonsCsv;
    
    return new Response(fullCsv, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="movie-rankings-${new Date().toISOString().split("T")[0]}.csv"`
      },
    });
  } catch (error) {
    console.error("Error exporting rankings:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        message: error.message || "Failed to export rankings" 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});