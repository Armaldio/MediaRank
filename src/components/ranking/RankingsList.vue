<script setup lang="ts">
import { ref, onMounted } from 'vue'
import rankingService, { type Movie } from '../../services/ranking'
import MovieCard from '../ui/MovieCard.vue'
import LoadingOverlay from '../ui/LoadingOverlay.vue'

const movies = ref<Movie[]>([])
const isLoading = ref(true)
const currentPage = ref(0)
const pageSize = 20
const hasMorePages = ref(true)

onMounted(async () => {
  await loadInitialMovies()
})

async function loadInitialMovies() {
  isLoading.value = true
  try {
    movies.value = await rankingService.getMoviesByRanking(pageSize, 0)
    currentPage.value = 0
    hasMorePages.value = movies.value.length === pageSize
  } catch (error) {
    console.error('Error loading rankings:', error)
  } finally {
    isLoading.value = false
  }
}

async function loadMoreMovies() {
  if (!hasMorePages.value || isLoading.value) return
  
  isLoading.value = true
  try {
    const nextPage = currentPage.value + 1
    const offset = nextPage * pageSize
    const newMovies = await rankingService.getMoviesByRanking(pageSize, offset)
    
    if (newMovies.length > 0) {
      movies.value = [...movies.value, ...newMovies]
      currentPage.value = nextPage
      hasMorePages.value = newMovies.length === pageSize
    } else {
      hasMorePages.value = false
    }
  } catch (error) {
    console.error('Error loading more movies:', error)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="rankings-list">
    <h1 class="rankings-title">Movie Rankings</h1>
    <p class="rankings-subtitle">Based on your comparisons using the OpenSkill algorithm</p>
    
    <div v-if="isLoading && movies.length === 0" class="rankings-loading">
      <LoadingOverlay />
    </div>
    
    <div v-else-if="movies.length === 0" class="no-rankings">
      <p>No rankings available yet.</p>
      <p>Start comparing movies to build your personal ranking.</p>
      <router-link to="/compare" class="btn btn-primary">Compare Movies</router-link>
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