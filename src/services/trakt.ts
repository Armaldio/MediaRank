import axios from "axios";
import { useToast } from "vue-toastification";
import { useUserPreferencesStore } from "../stores/userPreferences";
import { supabase } from "./supabase"; // Assuming you have a supabase client instance exported
import rankingService from "./ranking";
import { useMovieStore } from "@/stores/movieStore";

const toast = useToast();

const BASE_URL = "https://api.trakt.tv";
const CLIENT_ID = import.meta.env.VITE_TRAKT_CLIENT_ID;
// The REDIRECT_URI must match the one configured in your Trakt application settings
// and the one expected by your Supabase function `trakt-callback`
const REDIRECT_URI = `${window.location.origin}/auth/callback`;

if (!CLIENT_ID) {
  console.error(
    "Trakt.tv API key is missing. Please check your environment variables."
  );
}

// Create axios instance with default headers
// This instance is primarily for non-authenticated Trakt requests or requests
// proxied through your backend where the backend adds authentication.
const traktApi = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
    "trakt-api-version": "2",
    "trakt-api-key": CLIENT_ID,
  },
});

export interface TraktMovie {
  movie: {
    title: string;
    year: number;
    ids: {
      trakt: number;
      slug: string;
      imdb: string;
      tmdb: number;
    };
  };
  watched_at?: string;
  plays?: number;
}

export const traktService = {
  getAuthUrl() {
    const state = crypto.randomUUID();
    localStorage.setItem("trakt_oauth_state", state); // Store state locally to verify after redirect

    const params = new URLSearchParams({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      state: state,
    });

    return `${BASE_URL}/oauth/authorize?${params.toString()}`;
  },

  // This function is now handled by the Supabase Edge Function `trakt-callback`.
  // The component handling the /auth/callback route should call the Supabase function.
  async processCallback(code: string, state: string): Promise<boolean> {
    const savedState = localStorage.getItem("trakt_oauth_state");
    localStorage.removeItem("trakt_oauth_state"); // Clean up state

    if (!state || state !== savedState) {
      toast.error("Invalid OAuth state. Authentication failed.");
      return false;
    }

    try {
      // Get the current Supabase user session token
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session) {
        toast.error("User session not found. Please log in again.");
        console.error("Error getting Supabase session:", sessionError);
        return false;
      }

      // Call the Supabase function to handle the code exchange and token storage
      const { data, error } = await supabase.functions.invoke(
        "trakt-callback",
        {
          body: { code, state, savedState },
          // headers: { Authorization: `Bearer ${session.access_token}` } // Supabase client handles auth header
        }
      );

      if (error) {
        throw error; // Let the catch block handle it
      }

      if (data?.success) {
        toast.success(data.message || "Trakt account connected successfully!");
        // Optionally trigger a state update or fetch user preferences again
        const preferencesStore = useUserPreferencesStore();
        // await preferencesStore.fetchUserPreferences() // Example: Refresh preferences which might include Trakt link status
      } else {
        toast.error(data?.message || "Failed to connect Trakt account.");
        return false;
      }
      return true;
    } catch (error) {
      console.error("Error processing Trakt callback:", error);
      toast.error(
        `Failed to connect Trakt account: ${error.message || "Server error"}`
      );
      return false;
    }
  },

  // Token refresh is now handled implicitly by backend functions when they make Trakt API calls.

  // Fetching watched movies should now be done via a backend function
  // that securely uses the stored user tokens.
  async getWatchedMovies(): Promise<TraktMovie[]> {
    try {
      // Example: Call a Supabase function `trakt-get-watched`
      const { data, error } = await supabase.functions.invoke(
        "trakt-get-watched"
      );

      if (error) throw error;
      if (!data?.success) {
        toast.error(data?.message || "Could not fetch watched movies.");
        return [];
      }
      return data.movies || []; // Assuming the function returns { success: true, movies: [...] }
    } catch (error: any) {
      console.error("Error fetching watched movies:", error);
      toast.error(
        `Failed to fetch watch history: ${error.message || "Server error"}`
      );
      return [];
    }
  },

  async getMovieDetails(traktId: number): Promise<any> {
    try {
      const response = await traktApi.get(`/movies/${traktId}?extended=full`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching movie details for ID ${traktId}:`, error);
      toast.error("Failed to fetch movie details");
      return null;
    }
  },

  async getTMDBImageUrl(tmdbId: number): Promise<string | null> {
    try {
      const response = await axios.get(
        `${
          import.meta.env.VITE_SUPABASE_URL
        }/functions/v1/tmdb-image?id=${tmdbId}`
      );
      return response.data.poster_path;
    } catch (error) {
      console.error(`Error fetching TMDB image for ID ${tmdbId}:`, error);
      return null;
    }
  },

  // Syncing should also be triggered via a backend function.
  async syncWatchHistory(): Promise<boolean> {
    try {
      // Example: Call a Supabase function `sync-trakt`
      // This function would internally call Trakt, get movies, and update your DB.
      const { data, error } = await supabase.functions.invoke("sync-trakt");

      if (error) throw error;

      if (data?.success) {
        toast.success(
          data.message || "Watch history synchronized successfully!"
        );
        const preferencesStore = useUserPreferencesStore();
        const movieStore = useMovieStore();

        await movieStore.setMovies(
          data.movies.map((x) => ({
            ...x.movie,
            userRating: x.rating,
            userRatedAt: x.rated_at,
          }))
        );
        await preferencesStore.updateLastSyncDate(); // Update last sync date on success
        return true;
      } else {
        toast.error(data?.message || "Failed to sync watch history.");
        return false;
      }

      // Note: The logic for storing movies locally as a fallback is removed.
      // If offline capability is needed, it requires a more robust strategy.
      // The server-side sync is now the primary mechanism.
    } catch (error) {
      console.error("Error syncing watch history:", error);
      toast.error("Failed to sync watch history");
      return false;
    }
  },
};

export default traktService;
