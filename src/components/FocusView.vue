<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import FilmSheet from './FilmSheet.vue'
import Poster from './Poster.vue'
import SwipeCard from './SwipeCard.vue'
import { afterDuel, skipRival, undoDuel } from '@/lib/focus'
import { haptic } from '@/lib/haptic'
import { kindOf } from '@/lib/kind'
import { formatValue } from '@/lib/rating'
import { useDetailsStore } from '@/stores/details'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
const pages = useDetailsStore()
const router = useRouter()
const opened = ref<string | null>(null)

const focus = computed(() => ranking.focus!)
/** The ranking the target belongs to, whatever kind is selected elsewhere. */
const titles = computed(() =>
  ranking.ranked.filter((t) => kindOf(t.id) === kindOf(focus.value.id)),
)
const byId = computed(() => new Map(titles.value.map((t) => [t.id, t])))
const target = computed(() => byId.value.get(focus.value.id))
/** The target always stays on top. */
const films = computed(() => {
  const rival = byId.value.get(focus.value.rival ?? '')
  return target.value && rival ? [target.value, rival] : []
})
const place = computed(() => titles.value.findIndex((t) => t.id === focus.value.id) + 1)

watch(films, (pair) => pair.forEach((film) => void pages.load(film.id)), { immediate: true })

// The target or its rival left the library.
watch(
  () => [target.value, films.value.length] as const,
  ([found, shown]) => {
    if (!found) ranking.focus = null
    else if (focus.value.rival && !shown) ranking.focus = skipRival(focus.value, titles.value)
  },
  { immediate: true },
)

function judge(winner: string | null) {
  const [first, second] = films.value.map((f) => f.id)
  const matchId = winner
    ? ranking.record([winner, winner === first ? second : first])
    : ranking.record([first, second], true)
  ranking.focus = afterDuel(focus.value, matchId, target.value!.value, titles.value)
  haptic(focus.value.rival ? 12 : [30, 60, 80])
}

const other = (id: string) => films.value.find((f) => f.id !== id)!.id

function chooseFromSheet() {
  const id = opened.value
  opened.value = null
  if (id) judge(id)
}

function skip() {
  ranking.focus = skipRival(focus.value, titles.value)
}

function undo() {
  const last = focus.value.duels.at(-1)!
  ranking.focus = undoDuel(focus.value)
  ranking.remove(last.matchId)
}

function close() {
  ranking.focus = null
  void router.push('/rankings')
}
</script>

<template>
  <header class="focus-head">
    <strong>{{ target?.title }}</strong>
    <span v-if="focus.rival" class="muted">Duel {{ focus.duels.length + 1 }}</span>
    <button class="round" aria-label="Stop" @click="close">
      <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  </header>

  <div v-if="films.length" class="deck">
    <SwipeCard
      v-for="(film, index) in films"
      :key="`${focus.duels.length}-${film.id}`"
      :class="{ target: index === 0 }"
      :film="film"
      :details="pages.cache[film.id]?.details"
      :unavailable="pages.failed[film.id]"
      @prefer="judge(film.id)"
      @reject="judge(other(film.id))"
      @open="opened = film.id"
    />
    <span class="versus" aria-hidden="true">VS</span>
  </div>

  <div v-else-if="target" class="champion">
    <Poster :src="target.poster" :title="target.title" />
    <p>
      #{{ place }} / {{ titles.length }}
      <template v-if="!ranking.hideScores"> · {{ formatValue(target) }}</template>
    </p>
    <button class="button" @click="close">Done</button>
  </div>

  <div class="controls">
    <button class="round" aria-label="Undo" :disabled="!focus.duels.length" @click="undo">
      <svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
    </button>
    <template v-if="films.length">
      <button class="round" aria-label="Tie" @click="judge(null)">
        <svg viewBox="0 0 24 24"><path d="M6 9h12M6 15h12" /></svg>
      </button>
      <button class="round" aria-label="Skip" @click="skip">
        <svg viewBox="0 0 24 24"><path d="M5 5l9 7-9 7zM19 5v14" /></svg>
      </button>
    </template>
  </div>

  <FilmSheet
    v-if="opened && byId.has(opened)"
    :key="opened"
    :film="byId.get(opened)!"
    :details="pages.cache[opened]?.details"
    choosable
    @close="opened = null"
    @choose="chooseFromSheet"
  />
</template>
