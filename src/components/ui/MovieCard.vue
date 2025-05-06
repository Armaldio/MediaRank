<script setup lang="ts">
import { computed, ref } from 'vue'
import { format, parseISO } from 'date-fns'
import type { RatedMovie } from '../../services/ranking'
import { onMounted } from 'vue'

const props = defineProps<{
  movie: RatedMovie;
  ranking?: number;
  showRanking?: boolean;
  showDetails?: boolean;
  showStats?: boolean;
}>()

const posterImageError = ref(false)
const fanartImageError = ref(false)

const posterImageUrl = computed(() => {
  if (posterImageError.value || !props.movie.images?.poster?.[0]) {
    return `https://placehold.co/300x450/1E1E1E/CCCCCC?text=${encodeURIComponent(props.movie.title)}%0APoster`
  }
  return `https://${props.movie.images.poster[0]}`
})

const fanartImageUrl = computed(() => {
  if (fanartImageError.value || !props.movie.images?.fanart?.[0]) {
    // Fallback for fanart, could be a different placeholder or even the poster
    // Using a 16:9 placeholder for fanart
    return `https://placehold.co/640x360/1E1E1E/CCCCCC?text=${encodeURIComponent(props.movie.title)}%0AFanart`
  }
  // Assuming fanart URLs might also be full URLs or relative paths like posters
  const fanartPath = props.movie.images.fanart[0];
  if (fanartPath.startsWith('http')) {
    return fanartPath;
  }
  return `https://${fanartPath}`;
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

function handlePosterImageError() {
  posterImageError.value = true
}

function handleFanartImageError() {
  fanartImageError.value = true
}

const showDetailsModal = ref(false)
const isLoadingDetails = ref(false)
const movieDetails = ref<any>(null)
const trailerUrl = ref<string | null>(null)

async function openDetailsModal() {
  showDetailsModal.value = true
  if (!movieDetails.value) {
    isLoadingDetails.value = true
    try {
      // Try to fetch extra details from TMDB or Trakt
      const traktId = parseInt(props.movie.ids.trakt, 10)
      const traktService = (await import('../../services/trakt')).default
      movieDetails.value = await traktService.getMovieDetails(traktId)
      // Try to get trailer from TMDB if possible
      if (movieDetails.value?.ids?.tmdb) {
        trailerUrl.value = await traktService.getTMDBTrailerUrl(movieDetails.value.ids.tmdb)
      }
    } catch (err) {
      console.error('Failed to fetch movie details', err)
    } finally {
      isLoadingDetails.value = false
    }
  }
}
function closeDetailsModal() {
  showDetailsModal.value = false
}
</script>

<template>
  <div class="movie-card" :class="[rankClass]">
    <div class="movie-poster">
      <img
        class="poster-image"
        :src="posterImageUrl"
        :alt="`${movie.title} poster`"
        loading="lazy"
        @error="handlePosterImageError"
      />
      <img
        class="fanart-image"
        :src="fanartImageUrl"
        :alt="`${movie.title} fanart`"
        loading="lazy"
        @error="handleFanartImageError"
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
    <button class="movie-info-btn" @click.stop @mousedown.stop="openDetailsModal" :title="'More info about ' + movie.title">
      <span aria-label="More Info" role="img">ℹ️</span>
    </button>
    <div v-if="showDetailsModal" class="modal-overlay" @click.stop @mousedown.stop @click.self="closeDetailsModal">
      <div class="modal-content" @click.stop @mousedown.stop>
        <button class="modal-close" @click.stop @mousedown.stop="closeDetailsModal">&times;</button>
        <div v-if="isLoadingDetails" class="modal-loading">Loading...</div>
        <template v-else>
          <h2>{{ movieDetails?.title || movie.title }}</h2>
          <p v-if="movieDetails?.overview">{{ movieDetails.overview }}</p>
          <p v-else>No description available.</p>
          <div v-if="trailerUrl" class="trailer-container">
            <iframe :src="trailerUrl" width="100%" height="315" frameborder="0" allowfullscreen></iframe>
          </div>
          <div class="modal-stats">
            <div><strong>Year:</strong> {{ movie.year }}</div>
            <div><strong>Comparisons:</strong> {{ movie.comparisonCount }}</div>
            <div v-if="typeof movie.normalizedRating === 'number'"><strong>Skill Rating:</strong> {{ formattedRating }}</div>
            <div v-if="typeof movie.userRating === 'number'"><strong>My Trakt Rating:</strong> {{ userTraktRating }}</div>
          </div>
        </template>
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
  overflow: hidden;
  background-color: var(--color-surface-variant);
  flex-basis: 65%; // Poster container will take 65% of the card's height.
  flex-shrink: 0; // Prevent poster from shrinking to make space for info if card height is very small.

  img { // Common styles for both image types
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    transition: transform var(--transition-normal);
  }

  .poster-image {
    object-fit: contain; // Posters are often best with 'contain'
    display: block; // Show by default
  }

  .fanart-image {
    object-fit: cover; // Fanart usually looks better with 'cover'
    display: none; // Hide by default
  }

  .movie-card:hover & .poster-image,
  .movie-card:hover & .fanart-image { // Apply hover to the visible image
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
  min-height: 0; // Still good for flex children in general, especially on desktop.
  // overflow-y: auto; // Removed: We don't want this section to scroll.
}

.movie-title {
  font-size: 1rem;
  font-weight: 600;
  margin-bottom: var(--spacing-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.movie-year {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  margin-bottom: var(--spacing-1);
}

@media (max-width: 767px) { // Mobile specific styles
  .movie-poster {
    // flex-basis: auto; // Not needed if we use flex-grow
    // height: 180px;    // Removed: We want flexible height for the image
    flex-grow: 1;       // Allow poster to take remaining vertical space
    flex-shrink: 1;     // Allow poster to shrink if card is very short (default is 1)
    min-height: 50px;  // Set a minimum reasonable height for the image, adjust as needed

    .poster-image {
      display: none; // Hide poster on mobile
    }
    .fanart-image {
      display: block; // Show fanart on mobile
    }
  }

  .movie-info {
    flex-grow: 0;     // Info section takes only the height its content needs
    flex-shrink: 0;   // Prevent info section from shrinking its content
    padding: var(--spacing-1); // Slightly reduce padding on mobile if needed
  }

  .movie-title {
    font-size: 0.9rem; // Slightly smaller title on mobile
    // Ensure min-height to prevent layout jank if title is short
  }

  .movie-year {
    font-size: 0.8rem;
    margin-bottom: var(--spacing-1);
  }

  .movie-stats {
    gap: var(--spacing-1);
    .stat {
      font-size: 0.8rem;
    }
  }
}

.movie-stats {
  margin-top: auto; // Pushes stats to the bottom of the .movie-info flex container
  display: flex;
  flex-direction: column;
gap: 0;
  border-top: 1px solid var(--color-surface-variant);
  padding-top: var(--spacing-1);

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

.movie-info-btn {
  margin-top: var(--spacing-2);
  background: none;
  border: none;
  color: var(--color-text-secondary);
  font-size: 0.98rem;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 50%;
  line-height: 1;
  text-decoration: none;
  transition: background 0.18s, color 0.18s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  &:hover, &:focus {
    background: var(--color-surface-variant);
    color: var(--color-accent);
    outline: none;
  }
  &:active {
    background: var(--color-surface);
    color: var(--color-primary);
  }
  span[role="img"] {
    font-size: 1.1em;
    vertical-align: middle;
  }
}
.modal-overlay {
  position: fixed;
  z-index: 9999;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}
.modal-content {
  background: var(--color-surface);
  border-radius: var(--border-radius-md);
  padding: 2rem;
  max-width: 500px;
  width: 90vw;
  position: relative;
  box-shadow: var(--shadow-lg);
}
.modal-close {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  background: none;
  border: none;
  font-size: 2rem;
  color: var(--color-error);
  cursor: pointer;
}
.modal-loading {
  text-align: center;
  font-size: 1.2rem;
  color: var(--color-text-secondary);
}
.trailer-container {
  margin: 1rem 0;
}
.modal-stats {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>