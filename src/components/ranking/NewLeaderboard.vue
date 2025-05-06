<script setup lang="ts">
import { ref, onMounted } from 'vue'
import rankingService, { type RatedMovie } from '../../services/ranking'
import LeaderboardMovieCard from './LeaderboardMovieCard.vue'

const movies = ref<RatedMovie[]>([])
const isLoading = ref(true)

onMounted(async () => {
  isLoading.value = true
  try {
    movies.value = await rankingService.getMoviesByRanking(100, 0)
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="leaderboard-container">
    <h1 class="leaderboard-title">Movie Leaderboard</h1>
    <p class="leaderboard-subtitle">Your top-ranked movies, based on your comparisons</p>

    <div v-if="isLoading" class="leaderboard-loading">
      <span>Loading leaderboard...</span>
    </div>

    <div v-else-if="movies.length === 0" class="no-leaderboard-movies">
      <p>No movies ranked yet.</p>
      <router-link to="/compare" class="btn btn-primary">Start Comparing</router-link>
    </div>

    <div v-else class="leaderboard-list">
      <div
        v-for="(movie, idx) in movies"
        :key="movie.ids.trakt"
        class="leaderboard-row"
      >
        <div class="rank-badge" :class="[`rank-${idx+1}`]">{{ idx + 1 }}</div>
        <LeaderboardMovieCard :movie="movie" :ranking="idx+1" />
        <div class="leaderboard-rating">
          <span class="rating-label">Skill:</span>
          <span class="rating-value">{{ movie.normalizedRating?.toFixed(1) ?? 'N/A' }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.leaderboard-container {
  max-width: 700px;
  margin: 0 auto;
  padding: var(--spacing-2);
  width: 100%;
}

.leaderboard-title {
  text-align: center;
  font-size: 2rem;
  margin-bottom: var(--spacing-1);
  color: var(--color-primary);
}

.leaderboard-subtitle {
  text-align: center;
  margin-bottom: var(--spacing-4);
  color: var(--color-text-secondary);
}

.leaderboard-loading {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 200px;
  font-size: 1.2rem;
  color: var(--color-text-secondary);
}

.no-leaderboard-movies {
  text-align: center;
  padding: var(--spacing-4);
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  box-shadow: var(--shadow-sm);
}

.leaderboard-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-2);
}

.leaderboard-row {
  display: flex;
  align-items: center;
  background: var(--color-surface);
  border-radius: var(--border-radius-sm);
  box-shadow: var(--shadow-xs);
  padding: var(--spacing-2);
  gap: var(--spacing-2);
  transition: box-shadow 0.2s;
  position: relative;
  min-height: 100px;

  &:hover {
    box-shadow: var(--shadow-md);
  }

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: stretch;
    min-height: unset;
  }
}

.rank-badge {
  font-size: 1.5rem;
  font-weight: bold;
  background: var(--color-surface-variant);
  color: var(--color-primary);
  border-radius: 50%;
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: var(--spacing-2);
  flex-shrink: 0;
  border: 2px solid var(--color-primary);

  &.rank-1 {
    background: gold;
    color: #222;
    border-color: gold;
  }
  &.rank-2 {
    background: silver;
    color: #222;
    border-color: silver;
  }
  &.rank-3 {
    background: #cd7f32;
    color: #fff;
    border-color: #cd7f32;
  }
}

.leaderboard-rating {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 1.1rem;
  font-weight: 500;
  color: var(--color-accent);
  @media (max-width: 600px) {
    margin-left: 0;
    justify-content: flex-end;
    margin-top: var(--spacing-1);
  }
}
.rating-label {
  color: var(--color-text-secondary);
  font-size: 0.95rem;
}
.rating-value {
  font-size: 1.1rem;
  font-weight: 600;
}
</style>
