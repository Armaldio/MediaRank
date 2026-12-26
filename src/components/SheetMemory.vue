<script setup lang="ts">
import { computed, watch } from 'vue'
import Poster from './Poster.vue'
import { familyOf, kindOf, seasonNumber } from '@/lib/kind'
import { around, trailerUrl } from '@/lib/memory'
import type { RankedMovie } from '@/lib/rating'
import { useDetailsStore } from '@/stores/details'
import { useRankingStore } from '@/stores/ranking'
import { useSheetStore } from '@/stores/sheet'

const props = defineProps<{ film: RankedMovie }>()
const ranking = useRankingStore()
const pages = useDetailsStore()
const sheet = useSheetStore()

const trailer = computed(() => trailerUrl(props.film))
const then = computed(() => around(props.film, ranking.movies))

/** The watched seasons of a series, or the season itself. */
const seasons = computed(() => {
  if (kindOf(props.film.id) === 'season') return [props.film]
  if (kindOf(props.film.id) !== 'tv') return []
  return ranking.movies
    .filter((m) => kindOf(m.id) === 'season' && familyOf(m.id) === familyOf(props.film.id))
    .sort((a, b) => seasonNumber(a.id) - seasonNumber(b.id))
})
watch(seasons, (list) => list.forEach((s) => void pages.load(s.id)), { immediate: true })

const rows = computed(() =>
  seasons.value.flatMap((season) => {
    const episodes = pages.cache[season.id]?.details.episodeList ?? []
    const label = season.title.split(' · ').pop()!
    /** A series links to the page of each season, even one with no episode listed. */
    const linked = season.id !== props.film.id
    return linked || episodes.length ? [{ id: season.id, label, linked, episodes }] : []
  }),
)
</script>

<template>
  <a v-if="trailer" class="button ghost" :href="trailer" target="_blank" rel="noopener noreferrer">
    ▶ Trailer
  </a>

  <section v-for="row in rows" :key="row.id" class="strip">
    <h3>
      <button v-if="row.linked" class="opener" @click="sheet.open(row.id)">{{ row.label }} ›</button>
      <template v-else>{{ row.label }}</template>
    </h3>
    <ul v-if="row.episodes.length">
      <li v-for="episode in row.episodes" :key="episode.number" class="episode">
        <img v-if="episode.image" :src="episode.image" alt="" loading="lazy" />
        <span>{{ episode.number }}. {{ episode.title }}</span>
      </li>
    </ul>
  </section>

  <section v-if="then.length" class="strip">
    <h3>Around the same time</h3>
    <ul>
      <li v-for="other in then" :key="other.id" class="then">
        <button class="opener" @click="sheet.open(other.id)">
          <span class="cast-photo"><Poster :src="other.poster" :title="other.title" /></span>
          <span>{{ other.title }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>
