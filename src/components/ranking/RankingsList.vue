<script setup lang="ts">
import { ref, onMounted } from "vue";
import rankingService, { type Movie } from "../../services/ranking";
import MovieCard from "../ui/MovieCard.vue";
import LoadingOverlay from "../ui/LoadingOverlay.vue";
import { useMovieStore } from "@/stores/movieStore";

const movies = ref<Movie[]>([]);
const isLoading = ref(true);
const currentPage = ref(0);
const pageSize = 20;
const hasMorePages = ref(true);
const noBaseMoviesFound = ref(false); // New state for when no movies are in cache

onMounted(async () => {
  await loadInitialMovies();
});

async function loadInitialMovies() {
  isLoading.value = true;
  noBaseMoviesFound.value = false; // Reset state
  movies.value = []; // Clear previous movies

  try {
    // Step 1: Retrieve movies from local cache to check if any exist
    const movieStore = useMovieStore();
    const localMovies = movieStore.movies;

    if (localMovies.length === 0) {
      noBaseMoviesFound.value = true;
    } else {
      // Step 2: Local movies exist, so attempt to get them ranked
      const rankedMoviesData = await rankingService.getMoviesByRanking(
        pageSize,
        0
      );
      movies.value = rankedMoviesData;
      currentPage.value = 0;
    }
    console.log("movies", movies);
  } catch (error) {
    console.error("Error loading initial movies:", error);
    // movies.value is already empty or became [] due to error in getMoviesByRanking
  } finally {
    isLoading.value = false;
    hasMorePages.value = movies.value.length === pageSize; // Update based on actual movies loaded
  }
}

async function loadMoreMovies() {
  if (!hasMorePages.value || isLoading.value) return;

  isLoading.value = true;
  try {
    const nextPage = currentPage.value + 1;
    const offset = nextPage * pageSize;
    const newMovies = await rankingService.getMoviesByRanking(pageSize, offset);

    if (newMovies.length > 0) {
      movies.value = [...movies.value, ...newMovies];
      currentPage.value = nextPage;
      hasMorePages.value = newMovies.length === pageSize;
    } else {
      hasMorePages.value = false;
    }
  } catch (error) {
    console.error("Error loading more movies:", error);
  } finally {
    isLoading.value = false;
  }
}
</script>

<template>
  <div class="rankings-list">
    <h1 class="rankings-title">Movie Rankings</h1>
    <p class="rankings-subtitle">
      Based on your comparisons using the OpenSkill algorithm
    </p>

    <!-- Show loading overlay ONLY during the initial data fetch when movies array is still empty -->
    <div
      v-if="isLoading && movies.length === 0 && currentPage === 0"
      class="rankings-loading"
    >
      <LoadingOverlay />
    </div>

    <!-- Case 1: No base movies found in local storage after initial load -->
    <div v-else-if="!isLoading && noBaseMoviesFound" class="no-movies-synced">
      <p>No movies found in your local cache.</p>
      <p>
        Please sync your Trakt.tv watch history in the settings to build your
        movie list.
      </p>
      <router-link to="/settings" class="btn btn-primary"
        >Go to Settings</router-link
      >
    </div>
    <!-- Case 2: Base movies exist, but no ranked movies returned (e.g., no comparisons made yet) -->
    <div v-else-if="!isLoading && movies.length === 0" class="no-rankings">
      <p>No rankings available yet.</p>
      <p>Start comparing movies to build your personal ranking.</p>
      <router-link to="/compare" class="btn btn-primary"
        >Compare Movies</router-link
      >
    </div>

    <div v-else class="movies-grid">
      <div v-for="(movie, index) in movies" :key="movie.id" class="movie-item">
        <MovieCard
          :movie="movie"
          :ranking="index + 1"
          :showRanking="true"
          :showStats="true"
        />
      </div>
    </div>

    <div v-if="hasMorePages && movies.length > 0" class="load-more">
      <button
        class="btn btn-outline"
        @click="loadMoreMovies"
        :disabled="isLoading"
      >
        <span v-if="isLoading">Loading...</span>
        <span v-else>Load More</span>
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.rankings-list {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--spacing-2);
}

.rankings-title {
  text-align: center;
  margin-bottom: var(--spacing-1);
  font-size: 1.75rem;
  color: var(--color-primary);
}

.rankings-subtitle {
  text-align: center;
  margin-bottom: var(--spacing-4);
  color: var(--color-text-secondary);
}

.movies-grid {
  display: grid;
  grid-template-columns: repeat(1, 1fr);
  gap: var(--spacing-3);
  margin-bottom: var(--spacing-4);

  @media (min-width: 640px) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (min-width: 768px) {
    grid-template-columns: repeat(3, 1fr);
  }

  @media (min-width: 1024px) {
    grid-template-columns: repeat(4, 1fr);
  }

  @media (min-width: 1280px) {
    grid-template-columns: repeat(5, 1fr);
  }
}

.rankings-loading {
  height: 400px;
  position: relative;
}

.no-movies-synced {
  text-align: center;
  padding: var(--spacing-4);
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  box-shadow: var(--shadow-sm);

  p {
    margin-bottom: var(--spacing-2);
  }

  .btn {
    margin-top: var(--spacing-2);
  }
}

.no-rankings {
  text-align: center;
  padding: var(--spacing-4);
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  box-shadow: var(--shadow-sm);

  p {
    margin-bottom: var(--spacing-2);
  }

  .btn {
    margin-top: var(--spacing-2);
  }
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: var(--spacing-2);
}
</style>
