<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FilmSheet from '@/components/FilmSheet.vue'
import Poster from '@/components/Poster.vue'
import SwipeCard from '@/components/SwipeCard.vue'
import { bracket, newCup } from '@/lib/cup'
import { haptic } from '@/lib/haptic'
import { useDetailsStore } from '@/stores/details'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
const pages = useDetailsStore()
const opened = ref<string | null>(null)

const byId = computed(() => new Map(ranking.ranked.map((m) => [m.id, m])))
/** The cup of this kind, unless one of its titles has left the library. */
const cup = computed(() => {
  const saved = ranking.cups[ranking.kind]
  return saved?.entrants.every((id) => byId.value.has(id)) ? saved : null
})
const state = computed(() => cup.value && bracket(cup.value, ranking.matches))
/** The better ranked title is on top. */
const films = computed(
  () =>
    state.value?.pair
      ?.flatMap((id) => byId.value.get(id) ?? [])
      .sort((a, b) => b.mu - a.mu) ?? [],
)
const champion = computed(() => byId.value.get(state.value?.champion ?? ''))

const roundName = (titles: number) =>
  ({ 2: 'Final', 4: 'Semi-finals', 8: 'Quarter-finals' })[titles] ?? `Round of ${titles}`

watch(films, (pair) => pair.forEach((film) => void pages.load(film.id)), { immediate: true })

function start() {
  const next = newCup(ranking.pool.map((t) => t.id))
  if (next) ranking.cups = { ...ranking.cups, [ranking.kind]: next }
}

function choose(id: string) {
  const current = cup.value!
  const played = state.value!.played
  const other = films.value.find((f) => f.id !== id)!.id
  const matchId = ranking.record([id, other])
  ranking.cups = {
    ...ranking.cups,
    [ranking.kind]: { ...current, matchIds: [...current.matchIds.slice(0, played), matchId] },
  }
  haptic(state.value!.champion ? [30, 60, 80] : 12)
}

function chooseFromSheet() {
  const id = opened.value
  opened.value = null
  if (id) choose(id)
}

function undo() {
  const current = cup.value!
  const last = current.matchIds[state.value!.played - 1]
  ranking.cups = {
    ...ranking.cups,
    [ranking.kind]: { ...current, matchIds: current.matchIds.slice(0, state.value!.played - 1) },
  }
  ranking.remove(last)
}
</script>

<template>
  <template v-if="state?.pair && films.length === 2">
    <p class="cup-round">
      <strong>{{ roundName(state.round!.titles) }}</strong>
      <span v-if="state.round!.duels > 1" class="muted">
        {{ state.round!.duel }} / {{ state.round!.duels }}
      </span>
    </p>
    <div class="deck">
      <SwipeCard
        v-for="film in films"
        :key="`${state.played}-${film.id}`"
        :film="film"
        :details="pages.cache[film.id]?.details"
        :unavailable="pages.failed[film.id]"
        @prefer="choose(film.id)"
        @reject="choose(films.find((f) => f.id !== film.id)!.id)"
        @open="opened = film.id"
      />
      <span class="versus" aria-hidden="true">VS</span>
    </div>
  </template>

  <div v-else-if="champion" class="champion">
    <h2>Champion</h2>
    <Poster :src="champion.poster" :title="champion.title" />
    <p>{{ champion.title }}</p>
  </div>

  <div v-else class="empty">
    <button class="button" :disabled="ranking.pool.length < 2" @click="start">Start a cup</button>
  </div>

  <div v-if="cup" class="controls">
    <button class="round" aria-label="Undo" :disabled="!state?.played" @click="undo">
      <svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
    </button>
    <button class="round" aria-label="New cup" @click="start">
      <svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" /></svg>
    </button>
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
