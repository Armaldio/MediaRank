import { rate, Rating, rating } from "openskill";
import supabase from "./supabase";
import { useToast } from "vue-toastification";
import { useMovieStore } from "@/stores/movieStore";
import { useComparisonStore } from "@/stores/comparisonStore";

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
  draw?: boolean;
  movie1_id?: number;
  movie2_id?: number;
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
  // Helper to parse raw comparison data (e.g., from Supabase) into Comparison[]
  _parseRawComparisonData(rawData: any[]): Comparison[] {
    return rawData.map((d: any) => ({
      id: String(d.id), // Ensure id is string
      user_id: String(d.user_id), // Ensure user_id is string
      winner_id: parseInt(String(d.winner_id), 10), // Ensure string then parse to number
      loser_id: parseInt(String(d.loser_id), 10), // Ensure string then parse to number
      created_at: String(d.created_at), // Ensure created_at is string
      // Spread other potential fields if the select is not specific enough
      // or if d has more fields than Comparison interface.
      // However, it's better to ensure d matches Comparison structure.
    }));
  },

  async getMoviesByRanking(limit = 50, offset = 0): Promise<RatedMovie[]> {
    try {
      const comparisonStore = useComparisonStore();
      const comparisons: Comparison[] = comparisonStore.comparisons;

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
      const movieStore = useMovieStore();
      const movies = movieStore.movies;
      if (!movies || movies.length === 0) {
        console.warn("No movies found in Pinia store for ranking.");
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
        .filter((movie): movie is RatedMovie => movie !== null); // Remove nulls

      // Normalize conservativeRating to a 0-10 scale
      if (tempRatedMovies.length > 0) {
        const conservativeRatings = tempRatedMovies.map(
          (m) => m.conservativeRating
        );
        const minConservativeRating = Math.min(...conservativeRatings);
        const maxConservativeRating = Math.max(...conservativeRatings);
        const range = maxConservativeRating - minConservativeRating;

        tempRatedMovies = tempRatedMovies.map((movie) => {
          let normalizedRating = 5; // Default if range is 0 (e.g., single movie or all same rating)
          if (range > 0) {
            normalizedRating =
              ((movie.conservativeRating - minConservativeRating) / range) * 10;
          }
          // Ensure the rating is strictly between 0 and 10
          const updatedNormalizedRating = Math.max(
            0,
            Math.min(10, normalizedRating)
          );
          // Return a new object instead of mutating the existing one
          return { ...movie, normalizedRating: updatedNormalizedRating };
        });
      }

      // Sort by conservative rating DESC then apply pagination
      const sortedMovies = tempRatedMovies
        .sort((a, b) => b.conservativeRating - a.conservativeRating) // Sort by conservative rating DESC
        .slice(offset, offset + limit);

      console.log("sortedMovies with normalized ratings", sortedMovies);

      return sortedMovies;
    } catch (error) {
      console.error("Error fetching ranked movies:", error);
      toast.error("Failed to load movie rankings.");
      return [];
    }
  },

  /**
   * Returns the next pair of movies to compare, prioritizing unranked movies and never repeating duels.
   * Uses binary search dueling for unranked movies, otherwise picks the most informative ranked pair not yet dueled.
   */
  async getNextDuelPair(): Promise<[Movie, Movie] | null> {
    const movieStore = useMovieStore();
    const movies: Movie[] = movieStore.movies;
    const comparisonStore = useComparisonStore();
    const comparisons: Comparison[] = comparisonStore.comparisons;
    if (movies.length < 2) return null;

    // Build set of all dueled or skipped pairs (minId, maxId)
    const dueledPairs = new Set<string>();
    for (const comp of comparisons) {
      if (comp.draw) {
        // For skipped/draws, use movie1_id and movie2_id
        if (comp.movie1_id !== undefined && comp.movie2_id !== undefined) {
          const key = [
            Math.min(comp.movie1_id, comp.movie2_id),
            Math.max(comp.movie1_id, comp.movie2_id),
          ].join("-");
          dueledPairs.add(key);
        }
      } else {
        // For normal duels, use winner_id and loser_id
        const key = [
          Math.min(comp.winner_id, comp.loser_id),
          Math.max(comp.winner_id, comp.loser_id),
        ].join("-");
        dueledPairs.add(key);
      }
    }

    // Find all unique movie ids
    const movieIds = movies.map((m) => parseInt(m.ids.trakt, 10));
    // Find all ranked movie ids (any movie that has appeared in a comparison)
    const rankedIds = new Set<number>();
    for (const comp of comparisons) {
      rankedIds.add(comp.winner_id);
      rankedIds.add(comp.loser_id);
    }
    // Find unranked movies
    const unrankedMovies = movies.filter(
      (m) => !rankedIds.has(parseInt(m.ids.trakt, 10))
    );

    // Helper: get a movie by trakt id
    const getMovieById = (id: number) =>
      movies.find((m) => parseInt(m.ids.trakt, 10) === id);

    // Always build winCounts for all movies
    const winCounts: Record<number, number> = {};
    for (const comp of comparisons) {
      winCounts[comp.winner_id] = (winCounts[comp.winner_id] || 0) + 1;
    }

    // If any unranked movies exist, binary search duel against ranked
    if (unrankedMovies.length > 0 && rankedIds.size > 0) {
      // Pick the first unranked movie (could randomize)
      const unranked = unrankedMovies[0];
      // Get the current leaderboard (by rating or fallback to id order)
      // For now, sort by number of wins - fallback if no rating system
      const leaderboard = Array.from(rankedIds).sort(
        (a, b) => (winCounts[b] || 0) - (winCounts[a] || 0)
      );
      // Binary search to find insertion point
      let low = 0,
        high = leaderboard.length - 1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const opponentId = leaderboard[mid];
        const pairKey = [
          Math.min(parseInt(unranked.ids.trakt, 10), opponentId),
          Math.max(parseInt(unranked.ids.trakt, 10), opponentId),
        ].join("-");
        if (!dueledPairs.has(pairKey)) {
          const opponent = getMovieById(opponentId);
          if (opponent) return [unranked, opponent];
        }
        // Could use previous duel results to adjust low/high, but for now just try next
        // Try left then right
        if (Math.random() < 0.5) high = mid - 1;
        else low = mid + 1;
      }
      // If couldn't find a valid pair, fall back to random ranked
      for (const opponentId of leaderboard) {
        const pairKey = [
          Math.min(parseInt(unranked.ids.trakt, 10), opponentId),
          Math.max(parseInt(unranked.ids.trakt, 10), opponentId),
        ].join("-");
        if (!dueledPairs.has(pairKey)) {
          const opponent = getMovieById(opponentId);
          if (opponent) return [unranked, opponent];
        }
      }
    }

    // If all movies are ranked, pick the pair with the fewest duels or closest win counts
    // Build a list of all possible pairs
    let bestPair: [Movie, Movie] | null = null;
    let minWinDiff = Infinity;
    for (let i = 0; i < movies.length; i++) {
      for (let j = i + 1; j < movies.length; j++) {
        const id1 = parseInt(movies[i].ids.trakt, 10);
        const id2 = parseInt(movies[j].ids.trakt, 10);
        const pairKey = [Math.min(id1, id2), Math.max(id1, id2)].join("-");
        if (!dueledPairs.has(pairKey)) {
          // Prefer pairs with close win counts
          const diff = Math.abs((winCounts[id1] || 0) - (winCounts[id2] || 0));
          if (diff < minWinDiff) {
            minWinDiff = diff;
            bestPair = [movies[i], movies[j]];
          }
        }
      }
    }
    if (bestPair) return bestPair;

    // If all pairs have dueled, pick two random movies (fallback)
    const shuffled = [...movies].sort(() => Math.random() - 0.5);
    return [shuffled[0], shuffled[1]];
  },

  // Legacy method now uses the new duel selection
  async getMoviesForComparison(): Promise<[Movie, Movie] | null> {
    return await this.getNextDuelPair();
  },

  /**
   * Syncs local and remote comparisons for the given user. Merges both, removes duplicates, uploads unsynced, and updates local storage.
   */
  /**
   * Syncs all user data needed for the app to work after a successful connection.
   * Currently syncs comparisons; can be extended to sync movies and preferences.
   */
  async syncAllUserData(userId: string): Promise<void> {
    // Sync comparisons
    await this.syncComparisonsWithServer(userId);
    // Sync Trakt movies locally (one way, just like 'sync watch history' button)
    try {
      const traktService = (await import("./trakt")).default;
      await traktService.syncWatchHistory();
    } catch (err) {
      console.error("Error syncing Trakt movies:", err);
    }
  },

  async syncComparisonsWithServer(userId: string): Promise<void> {
    try {
      // 1. Fetch all remote comparisons
      const { data: remoteRaw, error: remoteError } = await supabase
        .from("comparisons")
        .select("*")
        .eq("user_id", userId);
      if (remoteError) throw remoteError;
      const remote = remoteRaw ? this._parseRawComparisonData(remoteRaw) : [];

      // 2. Load all local comparisons
      const comparisonStore = useComparisonStore();
      let local = comparisonStore.comparisons;

      // 3. Build a set of unique keys (winner_id, loser_id, created_at)
      const key = (c: Comparison) =>
        `${c.winner_id}-${c.loser_id}-${c.created_at}`;
      const remoteKeys = new Set(remote.map(key));
      const localKeys = new Set(local.map(key));

      // 4. Find local-only comparisons (not in remote)
      const unsynced = local.filter((c) => !remoteKeys.has(key(c)));

      // 5. Upload unsynced comparisons
      for (const comp of unsynced) {
        // Use original IDs for server
        const { error } = await supabase.from("comparisons").insert({
          user_id: comp.user_id,
          winner_id: comp.winner_id,
          loser_id: comp.loser_id,
          created_at: comp.created_at,
        });
        if (!error) {
          remote.push(comp); // Add to remote if upload succeeded
        }
      }

      // 6. Merge remote and local, remove duplicates
      const merged: Comparison[] = [];
      const seen = new Set<string>();
      for (const c of [...remote, ...local]) {
        const k = key(c);
        if (!seen.has(k)) {
          seen.add(k);
          merged.push(c);
        }
      }
      // 7. Save merged list locally
      comparisonStore.setComparisons(merged);
    } catch (err) {
      console.error("Error syncing comparisons:", err);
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

      // Save to Pinia store (reactive)
      const comparisonStore = useComparisonStore();
      const localComparisons = comparisonStore.comparisons.slice();
      const newLocalComparison: Comparison = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        user_id: userId,
        winner_id: parseInt(winnerId, 10), // Parse to number for local storage
        loser_id: parseInt(loserId, 10), // Parse to number for local storage
      };
      localComparisons.push(newLocalComparison);
      comparisonStore.setComparisons(localComparisons);

      // Then try to save to server (original string IDs as Supabase might expect text)
      const { error } = await supabase.from("comparisons").insert(comparison);

      if (error) throw error;

      toast.success("Comparison recorded!");
      // Sync after successful server insert
      await this.syncComparisonsWithServer(userId);
      return true;
    } catch (error) {
      console.error("Error recording comparison:", error);
      toast.warning(
        "Comparison saved locally. Will sync when connection is restored."
      );
      // Attempt sync in background (best effort)
      this.syncComparisonsWithServer(userId);
      return true; // Return true since we saved locally
    }
  },

  async getUserComparisonStats(
    userId: string
  ): Promise<{ total: number; recentComparisons: PopulatedComparison[] }> {
    try {
      const movieStore = useMovieStore();
      const allMovies = movieStore.movies;
      const movieMap = new Map<number, Movie>(
        allMovies.map((m) => [parseInt(m.ids.trakt, 10), m])
      );

      const populate = (comps: Comparison[]): PopulatedComparison[] => {
        return comps.map((comp) => ({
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

        recentUserComparisons = rawRecentData
          ? this._parseRawComparisonData(rawRecentData)
          : [];

        return {
          total: totalUserComparisons,
          recentComparisons: populate(recentUserComparisons),
        };
      } catch (error) {
        // If server fetch fails, use local data as a fallback for recent comparisons
        console.error("Error fetching from server, using local data:", error);
        const comparisonStore = useComparisonStore();
        const localComparisons = [...comparisonStore.comparisons].filter(
          (c) => c.user_id === userId
        );

        // For total, if count failed, we might use local length, but it could be inaccurate
        // For simplicity, if count succeeded but recent failed, totalUserComparisons would be set.
        // If count also failed, totalUserComparisons is 0. We can update it to local length.
        if (totalUserComparisons === 0) {
          totalUserComparisons = localComparisons.length;
        }

        recentUserComparisons = localComparisons
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
          )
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
  /**
   * Record a draw/skip between two movies for a user. Only updates localStorage for reactivity.
   */
  async recordDraw(
    userId: string,
    movie1Id: string,
    movie2Id: string
  ): Promise<boolean> {
    const comparisonStore = useComparisonStore();
    const localComparisons = comparisonStore.comparisons.slice();
    const newDrawComparison: Comparison = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      user_id: userId,
      winner_id: -1,
      loser_id: -1,
      draw: true,
      movie1_id: parseInt(movie1Id, 10),
      movie2_id: parseInt(movie2Id, 10),
    };
    localComparisons.push(newDrawComparison);
    comparisonStore.setComparisons(localComparisons);
    return true;
  },
};

export default rankingService;
