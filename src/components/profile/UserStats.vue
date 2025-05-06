<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useUserPreferencesStore } from '../../stores/userPreferences'
import rankingService, { type PopulatedComparison } from '../../services/ranking' // Updated import
import { format, parseISO } from 'date-fns'
import { useMovieStore } from '@/stores/movieStore';

const authStore = useAuthStore()
const preferencesStore = useUserPreferencesStore()
const isLoading = ref(true)
const totalComparisons = ref(0)
const recentComparisons = ref<PopulatedComparison[]>([]) // Updated type
const noBaseMoviesFound = ref(false) // New state for when no movies are in cache


const userId = computed(() => authStore.user?.id || '')
const lastSyncDate = computed(() => {
  if (!preferencesStore.lastSyncDate) return 'Never'
  return format(parseISO(preferencesStore.lastSyncDate), 'MMM d, yyyy h:mm a')
})

onMounted(async () => {
  await loadUserStats()
})

async function loadUserStats() {
  isLoading.value = true
  noBaseMoviesFound.value = false // Reset state
  // Default to empty/zero state before attempting to load
  totalComparisons.value = 0
  recentComparisons.value = []
  try {
    // Step 1: Check if base movies exist in local cache
    const movieStore = useMovieStore();
const localMovies = movieStore.movies;

    if (localMovies.length === 0) {
      noBaseMoviesFound.value = true;
      // totalComparisons and recentComparisons remain at their default empty/zero state
    } else {
      // Step 2: Movies exist, so proceed to get user comparison stats
      const stats = await rankingService.getUserComparisonStats(userId.value)
      totalComparisons.value = stats.total
      recentComparisons.value = stats.recentComparisons
      console.log('recentComparisons', recentComparisons)
    }
  } catch (error) {
    console.error('Error loading user stats:', error)
  } finally {
    isLoading.value = false
  }
}

function formatDate(dateStr: string) {
  return format(parseISO(dateStr), 'MMM d, yyyy')
}

async function exportRankings() {
  const blob = await rankingService.exportRankings(userId.value)
  if (!blob) return

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `movie-rankings-${format(new Date(), 'yyyy-MM-dd')}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="user-stats">
    <h2 class="stats-title">Your Statistics</h2>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">{{ totalComparisons }}</div>
        <div class="stat-label">Total Comparisons</div>
      </div>

      <div class="stat-card">
        <div class="stat-value">{{ lastSyncDate }}</div>
        <div class="stat-label">Last Trakt.tv Sync</div>
      </div>
    </div>

    <div class="recent-activity">
      <h3 class="activity-title">Recent Comparisons</h3>

      <div v-if="isLoading" class="loading-message">
        Loading recent activity...
      </div>

      <div v-else-if="noBaseMoviesFound" class="empty-state">
        <p>No movies found in your local cache.</p>
        <p>Please sync your Trakt.tv watch history in the settings to build your movie list and see your activity.</p>
        <router-link to="/settings" class="btn btn-primary">Go to Settings</router-link>
      </div>

      <div v-else-if="recentComparisons.length === 0" class="empty-state">
        <p>No comparisons yet. Start ranking movies!</p>
        <router-link to="/compare" class="btn btn-primary">Compare Movies</router-link>
      </div>

      <ul v-else class="activity-list">
        <li v-for="comparison in recentComparisons" :key="comparison.id!" class="activity-item">
          <div class="activity-date">{{ formatDate(comparison.created_at) }}</div>
          <div class="comparison-result">
            <span class="winner">{{ comparison.winner?.title }} ({{ comparison.winner?.year }})</span>
            <span class="versus">beat</span>
            <span class="loser">{{ comparison.loser?.title }} ({{ comparison.loser?.year }})</span>
          </div>
        </li>
      </ul>
    </div>

    <div class="export-section">
      <h3 class="export-title">Export Your Data</h3>
      <p class="export-description">Download your current movie rankings as a CSV file.</p>
      <button @click="exportRankings" class="btn btn-outline" :disabled="isLoading || noBaseMoviesFound">
        Export Rankings
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.user-stats {
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  padding: var(--spacing-3);
  box-shadow: var(--shadow-sm);
}

.stats-title {
  font-size: 1.5rem;
  margin-bottom: var(--spacing-3);
  color: var(--color-primary);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(1, 1fr);
  gap: var(--spacing-2);
  margin-bottom: var(--spacing-4);

  @media (min-width: 640px) {
    grid-template-columns: repeat(2, 1fr);
  }
}

.stat-card {
  background-color: var(--color-surface-variant);
  border-radius: var(--border-radius-sm);
  padding: var(--spacing-2);
  text-align: center;

  .stat-value {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--color-primary);
    margin-bottom: var(--spacing-1);
  }

  .stat-label {
    font-size: 0.875rem;
    color: var(--color-text-secondary);
  }
}

.recent-activity {
  margin-bottom: var(--spacing-4);

  .activity-title {
    font-size: 1.25rem;
    margin-bottom: var(--spacing-2);
    border-bottom: 1px solid var(--color-surface-variant);
    padding-bottom: var(--spacing-1);
  }
}

.activity-list {
  list-style: none;

  .activity-item {
    padding: var(--spacing-2) 0;
    border-bottom: 1px solid var(--color-surface-variant);

    &:last-child {
      border-bottom: none;
    }
  }

  .activity-date {
    font-size: 0.875rem;
    color: var(--color-text-secondary);
    margin-bottom: var(--spacing-1);
  }

  .comparison-result {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);

    @media (min-width: 640px) {
      flex-direction: row;
      align-items: center;
    }

    .winner {
      font-weight: 600;
      color: var(--color-primary);
    }

    .versus {
      color: var(--color-text-secondary);
      padding: 0 var(--spacing-1);
    }

    .loser {
      color: var(--color-text);
    }
  }
}

.empty-state {
  text-align: center;
  padding: var(--spacing-3);

  p {
    margin-bottom: var(--spacing-2);
  }
}

.loading-message {
  text-align: center;
  padding: var(--spacing-3);
  color: var(--color-text-secondary);
}

.export-section {
  padding-top: var(--spacing-3);
  border-top: 1px solid var(--color-surface-variant);

  .export-title {
    font-size: 1.25rem;
    margin-bottom: var(--spacing-1);
  }

  .export-description {
    margin-bottom: var(--spacing-2);
    color: var(--color-text-secondary);
    font-size: 0.875rem;
  }
}
</style>