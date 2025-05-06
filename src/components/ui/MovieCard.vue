<script setup lang="ts">
import { computed, ref } from 'vue'
import { format, parseISO } from 'date-fns'
import type { RatedMovie } from '../../services/ranking'

const props = defineProps<{
  movie: RatedMovie;
  ranking?: number;
  showRanking?: boolean;
  showDetails?: boolean;
  showStats?: boolean;
}>()

const imageError = ref(false)

const posterUrl = computed(() => {
  if (imageError.value || !props.movie.images?.poster?.[0]) {
    return `https://placehold.co/300x450/1E1E1E/CCCCCC?text=${encodeURIComponent(props.movie.title)}`
  }
  return `https://${props.movie.images.poster[0]}`
})

const formattedRating = computed(() => {
  // This refers to the app's internal skill rating (normalizedRating)
  if (typeof props.movie.normalizedRating === 'number') {
    return props.movie.normalizedRating.toFixed(1); // Display as "7.5" for example
  }
  return 'N/A';
})

const userTraktRating = computed(() => {
  // Assumes props.movie.rating is the user's Trakt rating (e.g., 7/10)
  if (typeof props.movie.userRating === 'number') {
    return `${props.movie.userRating}/10`;
  }
  return 'N/A';
});

const formattedRatedDate = computed(() => {
  // Assumes props.movie.rated_at is the ISO string for when the Trakt rating was given
  if (props.movie.userRatedAt) {
    try {
      return format(parseISO(props.movie.userRatedAt), 'MMM d, yyyy');
    } catch (error) {
      console.error('Error parsing userRatedAt date:', props.movie.userRatedAt, error);
      return 'Invalid Date';
    }
  }
  return 'N/A';
})

const rankClass = computed(() => {
  if (!props.ranking) return ''
  if (props.ranking <= 3) return `rank-${props.ranking}`
  return ''
})

function handleImageError() {
  imageError.value = true
}
</script>

<template>
  <div class="movie-card" :class="[rankClass]">
    <div class="movie-poster">
      <img
        :src="posterUrl"
        :alt="`${movie.title} poster`"
        loading="lazy"
        @error="handleImageError"
      />
      <div v-if="showRanking && ranking" class="movie-rank">{{ ranking }}</div>
    </div>
    <div class="movie-info">
      <h3 class="movie-title">{{ movie.title }}</h3>
      <p class="movie-year">{{ movie.year }}</p>

      <div v-if="showStats" class="movie-stats">
        <div class="stat">
          <span class="stat-label">Skill Rating:</span>
          <span class="stat-value">{{ formattedRating }}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Comparisons:</span>
          <span class="stat-value">{{ movie.comparisonCount }}</span>
        </div>
        <div class="stat" v-if="typeof props.movie.userRating === 'number'">
          <span class="stat-label">My Trakt Rating:</span>
          <span class="stat-value">{{ userTraktRating }}</span>
        </div>
        <div class="stat" v-if="props.movie.userRatedAt">
          <span class="stat-label">Rated On Trakt:</span>
          <span class="stat-value">{{ formattedRatedDate }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.movie-card {
  position: relative;
  border-radius: var(--border-radius-md);
  overflow: hidden;
  background-color: var(--color-surface);
  transition: transform var(--transition-normal), box-shadow var(--transition-normal);
  display: flex;
  flex-direction: column;
  height: 100%;
  box-shadow: var(--shadow-sm);
  min-width: 100%;

  &:hover {
    transform: translateY(-4px);
    box-shadow: var(--shadow-md);
  }

  &.rank-1 {
    position: relative;

    &::before {
      content: '👑';
      position: absolute;
      top: -15px;
      right: -10px;
      font-size: 30px;
      transform: rotate(25deg);
      z-index: 10;
    }
  }

  &.rank-1, &.rank-2, &.rank-3 {
    border: 2px solid;
  }

  &.rank-1 {
    border-color: gold;
  }

  &.rank-2 {
    border-color: silver;
  }

  &.rank-3 {
    border-color: #cd7f32; // bronze
  }
}

.movie-poster {
  position: relative;
  width: 100%;
  height: 0;
  padding-bottom: 150%; // 2:3 aspect ratio
  overflow: hidden;
  background-color: var(--color-surface-variant);

  img {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform var(--transition-normal);
  }

  .movie-card:hover & img {
    transform: scale(1.05);
  }
}

.movie-rank {
  position: absolute;
  top: 10px;
  left: 10px;
  background-color: var(--color-primary);
  color: white;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-weight: bold;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.movie-info {
  padding: var(--spacing-2);
  flex-grow: 1;
  display: flex;
  flex-direction: column;
}

.movie-title {
  font-size: 1rem;
  font-weight: 600;
  margin-bottom: var(--spacing-1);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.movie-year {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  margin-bottom: var(--spacing-1);
}

.movie-stats {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  border-top: 1px solid var(--color-surface-variant);
  padding-top: var(--spacing-1);
  margin-top: var(--spacing-1);

  .stat {
    display: flex;
    justify-content: space-between;
    font-size: 0.875rem;

    .stat-label {
      color: var(--color-text-secondary);
    }

    .stat-value {
      font-weight: 500;
    }
  }
}
</style>