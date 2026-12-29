<script setup lang="ts">
import { ref } from 'vue'
import Poster from '@/components/Poster.vue'
import { haptic } from '@/lib/haptic'
import { formatValue, type RankedMovie } from '@/lib/rating'
import { useRankingStore } from '@/stores/ranking'

const props = defineProps<{ films: RankedMovie[] }>()
const emit = defineEmits<{ answer: [ids: string[]]; open: [id: string] }>()

const ranking = useRankingStore()
const best = ref<string | null>(null)
const worst = ref<string | null>(null)

/** The match is answered as soon as both ends are chosen. */
function mark(id: string, end: 'best' | 'worst') {
  const [own, other] = end === 'best' ? [best, worst] : [worst, best]
  own.value = own.value === id ? null : id
  if (other.value === id) other.value = null
  if (!best.value || !worst.value) return haptic()
  const middle = props.films.map((f) => f.id).filter((f) => f !== best.value && f !== worst.value)
  emit('answer', [best.value, ...middle, worst.value])
}
</script>

<template>
  <ul class="best-worst">
    <li v-for="film in films" :key="film.id" :class="{ best: best === film.id, worst: worst === film.id }">
      <button class="opener" @click="emit('open', film.id)">
        <Poster :src="film.poster" :title="film.title" />
        <span class="rank-text">
          <span class="rank-title">{{ film.title }}</span>
          <span v-if="!ranking.hideScores" class="rank-score">{{ formatValue(film) }}</span>
        </span>
      </button>
      <button
        class="round up"
        :aria-label="`Best: ${film.title}`"
        :aria-pressed="best === film.id"
        @click="mark(film.id, 'best')"
      >
        <svg viewBox="0 0 24 24"><path d="m6 14 6-6 6 6" /></svg>
      </button>
      <button
        class="round down"
        :aria-label="`Worst: ${film.title}`"
        :aria-pressed="worst === film.id"
        @click="mark(film.id, 'worst')"
      >
        <svg viewBox="0 0 24 24"><path d="m6 10 6 6 6-6" /></svg>
      </button>
    </li>
  </ul>
</template>
