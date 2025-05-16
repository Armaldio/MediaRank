<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../../stores/auth'
import rankingService, { type Movie } from '../../services/ranking'
import MovieCard from '../ui/MovieCard.vue'
import LoadingOverlay from '../ui/LoadingOverlay.vue'

const authStore = useAuthStore()
const moviePair = ref<[Movie, Movie] | null>(null)
const isLoading = ref(true)
const processingDecision = ref(false)

const userId = computed(() => authStore.user?.id || '')

onMounted(async () => {
  await loadMoviePair()
})

async function loadMoviePair() {
  isLoading.value = true
  try {
    moviePair.value = await rankingService.getMoviesForComparison()
    console.log('moviePair.value', moviePair.value)
  } catch (error) {
    console.error('Error loading movie pair:', error)
  } finally {
    isLoading.value = false
  }
}

async function selectMovie(winnerId: string, loserId: string) {
  if (processingDecision.value) return

  processingDecision.value = true
  try {
    await rankingService.recordComparison(userId.value, winnerId, loserId)
    await loadMoviePair()
  } catch (error) {
    console.error('Error recording comparison:', error)
  } finally {
    processingDecision.value = false
  }
}
async function recordDraw() {
  if (processingDecision.value || !moviePair.value) return;
  processingDecision.value = true;
  try {
    rankingService.recordDraw(userId.value, moviePair.value[0].ids.trakt, moviePair.value[1].ids.trakt);
    await loadMoviePair();
  } catch (error) {
    console.error('Error recording draw:', error);
  } finally {
    processingDecision.value = false;
  }
}
</script>

<template>
  <div class="comparison-view">
    <h1 class="comparison-title">Which movie do you prefer?</h1>
    <p class="comparison-subtitle">Click on the movie you enjoyed more</p>

    <div class="comparison-container" v-if="!isLoading && moviePair">
      <div class="movie-option" @click="selectMovie(moviePair[0].ids.trakt, moviePair[1].ids.trakt)">
        <MovieCard :movie="moviePair[0]" :showStats="true" />
      </div>

      <div class="versus">
        <span>VS</span>
      </div>

      <div class="movie-option" @click="selectMovie(moviePair[1].ids.trakt, moviePair[0].ids.trakt)">
        <MovieCard :movie="moviePair[1]" :showStats="true" />
      </div>
    </div>

    <div v-else-if="!isLoading && !moviePair" class="no-movies">
      <p>Not enough movies available for comparison.</p>
      <p>Please sync your Trakt.tv watch history in the settings.</p>
      <router-link to="/settings" class="btn btn-primary">Go to Settings</router-link>
    </div>

    <LoadingOverlay v-if="isLoading || processingDecision" transparent />

    <div class="comparison-actions" v-if="!isLoading && moviePair">
      <button class="btn btn-secondary" @click="recordDraw">
        Skip
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.comparison-view {
  padding: var(--spacing-2);
  position: relative;
  max-width: 1000px;
  width: 90%; // Use more width on smaller screens
  margin: 0 auto; // Ensure centering
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;

  @media (min-width: 768px) {
    width: 70%; // Revert to 70% on larger screens
  }
}

.comparison-title {
  text-align: center;
  margin-bottom: var(--spacing-1);
  font-size: 1.75rem;
  color: var(--color-primary);
  font-size: 1.5rem; // Default smaller size for mobile

  @media (min-width: 768px) {
    font-size: 1.75rem; // Larger size for desktop
  }
}

.comparison-subtitle {
  text-align: center;
  margin-bottom: var(--spacing-4);
  color: var(--color-text-secondary);
  display: none;

  @media (min-width: 768px) {
    display: block;
  }
}

.comparison-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-1);
  flex-grow: 1;
  min-height: 0; // Important for flex children that need to shrink
  overflow: hidden;
  width: 100%;

  @media (min-width: 768px) {
    flex-direction: row;
    align-items: stretch;
    gap: var(--spacing-3);
  }
}

.movie-option {
  flex: 1;
  cursor: pointer;
  transition: transform var(--transition-normal);
  display: flex;
  max-width: 300px;
  width: 100%;
  max-height: 100%;
  min-height: 0;

  &:hover {
    transform: scale(1.03);
  }

  @media (min-width: 768px) {
    max-width: none;
    min-width: 0; /* Allow flex item to shrink fully, ignoring content's min-width */
  }
}



.versus {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-accent);

  span {
    background-color: var(--color-secondary);
    border-radius: 50%;
    width: 60px;
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 15px rgba(255, 107, 107, 0.3);
  }
}

@media (max-width: 768px) {
  .versus {
    font-size: 1rem;
    margin: -16px;
    z-index: 1;

    span {
    width: 30px;
    height: 30px;
  }
  }
}

.comparison-actions {
  display: flex;
  justify-content: center;
  margin-top: var(--spacing-3); // Increased margin for better separation
  padding-bottom: var(--spacing-1); // Ensure some padding at the very bottom within .comparison-view
}

.no-movies {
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
</style>
