import { rate, Rating, rating } from "openskill";
import supabase from "./supabase";
import { useToast } from "vue-toastification";

const toast = useToast();

export interface Movie {
  ids: {
    imdb: string;
    slug: string;
    tmdb: string;
    trakt: string;
  };
  images: {
    fanart: string[];
    poster: string[];
    logo: string[];
    clearart: string[];
    banner: string[];
    thumb: string[];
  };
  title: string;
  year: number;
}

export interface Comparison {
  id: string;
  user_id: string;
  winner_id: number;
  loser_id: number;
  created_at: string;
}

// Interface for comparisons populated with movie details
export interface PopulatedComparison extends Comparison {
  winner?: Movie;
  loser?: Movie;
}

interface MovieRating {
  trakt_id: number;
  mu: number;
  sigma: number;
  rating: number;
  comparison_count: number;
}

// Extend Movie interface to include rating details for ranked lists
export interface RatedMovie extends Movie {
  rating: number; // OpenSkill ordinal rating
  conservativeRating: number; // mu - 3 * sigma
  normalizedRating: number; // conservativeRating mapped to 0-10 scale
  comparisonCount: number;
  mu: number;
  sigma: number;
}
// Local storage keys
const MOVIES_STORAGE_KEY = "movierank_movies";
const COMPARISONS_STORAGE_KEY = "movierank_comparisons";

export const rankingService = {
  // Load movies from local storage
  loadMoviesFromStorage(): Movie[] {
    const stored = localStorage.getItem(MOVIES_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  // Save movies to local storage
  saveMoviesToStorage(movies: Movie[]) {
    console.log("saving movies", movies);
    localStorage.setItem(MOVIES_STORAGE_KEY, JSON.stringify(movies));
  },

    // Helper to parse raw comparison data (e.g., from Supabase) into Comparison[]
    _parseRawComparisonData(rawData: any[]): Comparison[] {
      return rawData.map((d: any) => ({
        id: String(d.id), // Ensure id is string
        user_id: String(d.user_id), // Ensure user_id is string
        winner_id: parseInt(String(d.winner_id), 10), // Ensure string then parse to number
        loser_id: parseInt(String(d.loser_id), 10),   // Ensure string then parse to number
        created_at: String(d.created_at), // Ensure created_at is string
        // Spread other potential fields if the select is not specific enough
        // or if d has more fields than Comparison interface.
        // However, it's better to ensure d matches Comparison structure.
      }));
    },

  // Load comparisons from local storage
  loadComparisonsFromStorage(): Comparison[] {
    const stored = localStorage.getItem(COMPARISONS_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  // Save comparisons to local storage
  saveComparisonsToStorage(comparisons: Comparison[]) {
    localStorage.setItem(COMPARISONS_STORAGE_KEY, JSON.stringify(comparisons));
  },

  async getMoviesByRanking(limit = 50, offset = 0): Promise<RatedMovie[]> {
    try {
      // Get comparisons from local storage first
      // let comparisons = this.loadComparisonsFromStorage();

      // If no local comparisons, try to fetch from server
      // if (!comparisons.length) {
        let comparisons: Comparison[] = [];
        const { data: rawData, error } = await supabase  
        .from("comparisons")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (rawData) {
        comparisons = this._parseRawComparisonData(rawData);
        // this.saveComparisonsToStorage(data);
      }
      // }

      // Calculate ratings using OpenSkill
      const movieRatings = new Map<number, MovieRating>();

      const defaultRating = {
        mu: 25.0,
        sigma: 8.333,
        rating: 0.0,
        comparison_count: 0,
      };

      // Initialize ratings for all movies
      comparisons.forEach((comp) => {
        if (!movieRatings.has(comp.winner_id)) {
          movieRatings.set(comp.winner_id, {
            trakt_id: comp.winner_id,
            ...defaultRating,
          });
        }
        if (!movieRatings.has(comp.loser_id)) {
          movieRatings.set(comp.loser_id, {
            trakt_id: comp.loser_id,
            ...defaultRating,
          });
        }
      });

      // Process comparisons in chronological order
      comparisons
        .sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )
        .forEach((comp) => {
          const winner = movieRatings.get(comp.winner_id)!;
          const loser = movieRatings.get(comp.loser_id)!;

          const teams = [
            [{ mu: winner.mu, sigma: winner.sigma }],
            [{ mu: loser.mu, sigma: loser.sigma }],
          ];

          const [winnerNew, loserNew] = rate(teams);

          winner.mu = winnerNew[0].mu;
          winner.sigma = winnerNew[0].sigma;
          winner.rating = rating(winnerNew[0]);
          winner.comparison_count++;

          loser.mu = loserNew[0].mu;
          loser.sigma = loserNew[0].sigma;
          loser.rating = rating(loserNew[0]);
          loser.comparison_count++;
        });

      // Load all movie details we have stored
      const movies = this.loadMoviesFromStorage();
      if (!movies || movies.length === 0) {
        console.warn("No movies found in local storage for ranking.");
        return [];
      }

      // Map ratings to movies and calculate conservative rating
      let tempRatedMovies: RatedMovie[] = movies
        .map((movie) => {
          const movieRating = movieRatings.get(parseInt(movie.ids.trakt, 10)); // Ensure trakt ID is number
          if (movieRating) {
            const conservativeRating = movieRating.mu - 3 * movieRating.sigma;
            return {
              ...movie,
              rating: movieRating.rating,
              conservativeRating: conservativeRating,
              normalizedRating: 0, // Placeholder, will calculate next
              comparisonCount: movieRating.comparison_count,
              mu: movieRating.mu,
              sigma: movieRating.sigma,
            };
          }
          return null; // Movie exists but has no rating (wasn't in any comparison)
        })
        .filter((movie): movie is RatedMovie => movie !== null) // Remove nulls

        
      // Normalize conservativeRating to a 0-10 scale
      if (tempRatedMovies.length > 0) {
        const conservativeRatings = tempRatedMovies.map(m => m.conservativeRating);
        const minConservativeRating = Math.min(...conservativeRatings);
        const maxConservativeRating = Math.max(...conservativeRatings);
        const range = maxConservativeRating - minConservativeRating;

        tempRatedMovies = tempRatedMovies.map(movie => {
          let normalizedRating = 5; // Default if range is 0 (e.g., single movie or all same rating)
          if (range > 0) {
            normalizedRating = ((movie.conservativeRating - minConservativeRating) / range) * 10;
          }
          // Ensure the rating is strictly between 0 and 10
          movie.normalizedRating = Math.max(0, Math.min(10, normalizedRating));
          return movie;
        });
      }

      // Sort by conservative rating DESC then apply pagination
      const sortedMovies = tempRatedMovies
        .sort((a, b) => b.conservativeRating - a.conservativeRating) // Sort by conservative rating DESC
        .slice(offset, offset + limit)
        
        console.log("sortedMovies with normalized ratings", sortedMovies)

      return sortedMovies;
    } catch (error) {
      console.error("Error fetching ranked movies:", error);
      toast.error("Failed to load movie rankings.");
      return [];
    }
  },

  async getMoviesForComparison(): Promise<[Movie, Movie] | null> {
    try {
      // Get cached movies first
      const cachedMovies = this.loadMoviesFromStorage();

      console.log("cachedMovies", cachedMovies);

      if (cachedMovies.length >= 2) {
        // Randomly select two movies from cache
        const shuffled = [...cachedMovies].sort(() => Math.random() - 0.5);
        return [shuffled[0], shuffled[1]];
      }

      throw new Error("Not enough movies");
    } catch (error) {
      console.error("Error fetching movies for comparison:", error);

      // If we have any cached movies, use them as fallback
      const cachedMovies = this.loadMoviesFromStorage();
      if (cachedMovies.length >= 2) {
        const shuffled = [...cachedMovies].sort(() => Math.random() - 0.5);
        return [shuffled[0], shuffled[1]];
      }

      toast.error("Failed to load movies for comparison.");
      return null;
    }
  },

  async recordComparison(
    userId: string,
    winnerId: string,
    loserId: string
  ): Promise<boolean> {
    try {
      const comparison = {
        user_id: userId,
        winner_id: winnerId,
        loser_id: loserId,
      };

      console.log("comparison", comparison);

      // Save to local storage first
      const localComparisons = this.loadComparisonsFromStorage();
      const newLocalComparison: Comparison = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        user_id: userId,
        winner_id: parseInt(winnerId, 10), // Parse to number for local storage
        loser_id: parseInt(loserId, 10),   // Parse to number for local storage
      };
      localComparisons.push(newLocalComparison);
      this.saveComparisonsToStorage(localComparisons);


      // Then try to save to server (original string IDs as Supabase might expect text)
      const { error } = await supabase.from("comparisons").insert(comparison);

      if (error) throw error;

      toast.success("Comparison recorded!");
      return true;
    } catch (error) {
      console.error("Error recording comparison:", error);
      toast.warning(
        "Comparison saved locally. Will sync when connection is restored."
      );
      return true; // Return true since we saved locally
    }
  },

  async getUserComparisonStats(
    userId: string
  ): Promise<{ total: number; recentComparisons: PopulatedComparison[] }> {
    try {
      const allMovies = this.loadMoviesFromStorage();
      const movieMap = new Map<number, Movie>(
        allMovies.map(m => [parseInt(m.ids.trakt, 10), m])
      );

      const populate = (comps: Comparison[]): PopulatedComparison[] => {
        return comps.map(comp => ({
          ...comp,
          winner: movieMap.get(comp.winner_id),
          loser: movieMap.get(comp.loser_id),
        }));
      };

      let totalUserComparisons = 0;
      let recentUserComparisons: Comparison[] = [];


      try {
        // Fetch total count from server
        const { count, error: countError } = await supabase
          .from("comparisons")
          .select("*", { count: "exact", head: true })
          .eq("user_id", userId);

        if (countError) throw countError;
        totalUserComparisons = count || 0;


        // Fetch recent comparisons from server
        const { data: rawRecentData, error: recentError } = await supabase
          .from("comparisons")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(10);

        if (recentError) throw recentError;

        recentUserComparisons = rawRecentData ? this._parseRawComparisonData(rawRecentData) : [];


        return {
          total: totalUserComparisons,
          recentComparisons: populate(recentUserComparisons),

        };
      } catch (error) {
        // If server fetch fails, use local data as a fallback for recent comparisons
        console.error("Error fetching from server, using local data:", error);
        const localComparisons = this.loadComparisonsFromStorage().filter(c => c.user_id === userId);
        
        // For total, if count failed, we might use local length, but it could be inaccurate
        // For simplicity, if count succeeded but recent failed, totalUserComparisons would be set.
        // If count also failed, totalUserComparisons is 0. We can update it to local length.
        if (totalUserComparisons === 0) {
          totalUserComparisons = localComparisons.length;
        }

        recentUserComparisons = localComparisons
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          .slice(0, 10);

        return {
          total: localComparisons.length,
          recentComparisons: localComparisons
            .sort(
              (a, b) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
            )
            .slice(0, 10),
        };
      }
    } catch (error) {
      console.error("Error fetching user comparison stats:", error);
      toast.error("Failed to load comparison statistics.");
      return { total: 0, recentComparisons: [] };
    }
  },

  async exportRankings(userId: string): Promise<Blob | null> {
    try {
      const response = await fetch(
        `${
          import.meta.env.VITE_SUPABASE_URL
        }/functions/v1/export-rankings?userId=${userId}`,
        {
          headers: {
            Authorization: `Bearer ${
              import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY
            }`,
          },
        }
      );

      if (!response.ok) throw new Error("Failed to export rankings");

      const blob = await response.blob();
      return blob;
    } catch (error) {
      console.error("Error exporting rankings:", error);
      toast.error("Failed to export rankings data.");
      return null;
    }
  },
};

export default rankingService;
