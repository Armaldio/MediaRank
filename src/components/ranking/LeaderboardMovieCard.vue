<script setup lang="ts">
import { computed } from 'vue'
import type { RatedMovie } from '../../services/ranking'

const props = defineProps<{
  movie: RatedMovie
  ranking: number
}>()

const posterUrl = computed(() => {
  if (props.movie.images?.poster?.[0]) {
    const url = props.movie.images.poster[0]
    return url.startsWith('http') ? url : `https://${url}`
  }
  return `https://placehold.co/80x120/1E1E1E/CCCCCC?text=${encodeURIComponent(props.movie.title)}%0APoster`
})

const skillRating = computed(() =>
  typeof props.movie.normalizedRating === 'number' ? props.movie.normalizedRating.toFixed(1) : 'N/A'
)

const traktRating = computed(() =>
  typeof props.movie.userRating === 'number' ? `${props.movie.userRating}/10` : null
)

const year = computed(() => props.movie.year || '—')
const comparisonCount = computed(() => props.movie.comparisonCount ?? 0)
</script>

<template>
  <div class="lb-movie-card">
    <div class="lb-poster-container">
      <img class="lb-poster" :src="posterUrl" :alt="movie.title + ' poster'" loading="lazy" />
      <span class="lb-rank-badge" :class="[`rank-${ranking}`]">{{ ranking }}</span>
    </div>
    <div class="lb-info">
      <div class="lb-title-row">
        <span class="lb-title">{{ movie.title }}</span>
        <span class="lb-year">({{ year }})</span>
      </div>
      <div class="lb-stats">
        <span class="lb-skill">Skill: <b>{{ skillRating }}</b></span>
        <span class="lb-comparisons">Comparisons: <b>{{ comparisonCount }}</b></span>
        <span class="lb-trakt" v-if="traktRating">Trakt: <b>{{ traktRating }}</b></span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.lb-movie-card {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  background: var(--color-surface);
  border-radius: var(--border-radius-md);
  box-shadow: var(--shadow-xs);
  padding: var(--spacing-2);
  min-height: 90px;
  transition: box-shadow 0.2s;
  position: relative;
  width: 100%;
  @media (max-width: 600px) {
    flex-direction: column;
    align-items: stretch;
    min-height: unset;
    gap: var(--spacing-1);
    padding: var(--spacing-1);
  }
}
.lb-poster-container {
  position: relative;
  width: 80px;
  height: 120px;
  flex-shrink: 0;
  @media (max-width: 600px) {
    width: 60px;
    height: 90px;
  }
}
.lb-poster {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: var(--border-radius-xs);
  background: #222;
}
.lb-rank-badge {
  position: absolute;
  top: -10px;
  left: -10px;
  background: var(--color-surface-variant);
  color: var(--color-primary);
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 1.1rem;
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
.lb-info {
  flex: 1 1 0%;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  min-width: 0;
}
.lb-title-row {
  display: flex;
  align-items: baseline;
  gap: 0.4em;
  flex-wrap: wrap;
  min-width: 0;
}
.lb-title {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 18em;
}
.lb-year {
  color: var(--color-text-secondary);
  font-size: 1rem;
}
.lb-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5em 1.5em;
  font-size: 0.97rem;
  color: var(--color-text-secondary);
  b {
    color: var(--color-text);
    font-weight: 600;
  }
  @media (max-width: 600px) {
    flex-direction: column;
    gap: 0.3em;
  }
}
</style>
