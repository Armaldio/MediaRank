<script setup lang="ts">
import { computed, watch } from 'vue'
import KindPicker from '@/components/KindPicker.vue'
import Poster from '@/components/Poster.vue'
import type { Kind } from '@/lib/kind'
import { decade, groups, surprises } from '@/lib/profile'
import type { RankedMovie } from '@/lib/rating'
import { needsFacts, useFactsStore } from '@/stores/facts'
import { useRankingStore } from '@/stores/ranking'
import { useSheetStore } from '@/stores/sheet'

const ranking = useRankingStore()
const sheet = useSheetStore()
const store = useFactsStore()

const wanted = computed(() => ranking.visible.map((t) => t.id).filter(needsFacts))
const missing = computed(() => wanted.value.filter((id) => !store.facts[id]).length)
watch(
  () => [ranking.kind, ranking.movies, store.loading] as const,
  ([kind, movies], previous) => {
    // Not when a load has just ended: what is left then has failed.
    if (!previous || kind !== previous[0] || movies !== previous[1]) {
      void store.load(() => wanted.value)
    }
  },
  { immediate: true },
)

const makerLabels: Record<Kind, string> = {
  movie: 'Directors',
  tv: 'Studios',
  season: 'Studios',
  game: 'Companies',
  boardgame: 'Designers',
  book: 'Authors',
}

const genres = (t: RankedMovie) => (needsFacts(t.id) ? store.facts[t.id]?.genres : t.genres) ?? []
const makers = (t: RankedMovie) => (needsFacts(t.id) ? store.facts[t.id]?.makers : t.makers) ?? []

const sections = computed(() =>
  [
    { label: 'Genres', rows: groups(ranking.visible, genres).slice(0, 8) },
    { label: makerLabels[ranking.kind], rows: groups(ranking.visible, makers).slice(0, 8) },
    {
      label: 'Decades',
      // Plain averages: decades are read in order, not ranked.
      rows: groups(ranking.visible, decade)
        .map((row) => ({ ...row, score: row.value }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    },
  ].filter((section) => section.rows.length),
)
const surprising = computed(() => surprises(ranking.visible))
</script>

<template>
  <section class="stack">
    <div class="progress-head"><KindPicker /></div>

    <div class="panel">
      <h2>Surprises</h2>
      <ul v-if="surprising.length" class="list">
        <li
          v-for="{ title, gap } in surprising"
          :key="title.id"
          class="row"
          role="button"
          tabindex="0"
          @click="sheet.open(title.id)"
          @keydown.enter="sheet.open(title.id)"
        >
          <span class="thumb"><Poster :src="title.poster" :title="title.title" /></span>
          <span class="info">
            <span class="row-title">{{ title.title }}</span>
            <span class="muted">★ {{ title.score }} → {{ title.value.toFixed(1) }}</span>
          </span>
          <strong class="move" :class="gap > 0 ? 'up' : 'down'">
            {{ gap > 0 ? '+' : '−' }}{{ Math.abs(gap).toFixed(1) }}
          </strong>
        </li>
      </ul>
      <p v-else class="muted">None yet</p>
    </div>

    <p v-if="store.loading && missing" class="muted centered" aria-live="polite">
      {{ wanted.length - missing }} / {{ wanted.length }}
    </p>

    <div v-for="section in sections" :key="section.label" class="panel">
      <h2>{{ section.label }}</h2>
      <ul class="taste">
        <li v-for="row in section.rows" :key="row.name">
          <span class="row-title">{{ row.name }}</span>
          <span class="muted">{{ row.count }}</span>
          <strong class="value">{{ row.score.toFixed(1) }}</strong>
          <span class="track"><span :style="{ width: `${row.score * 10}%` }" /></span>
        </li>
      </ul>
    </div>
  </section>
</template>
