<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BestWorst from '@/components/BestWorst.vue'
import CupView from '@/components/CupView.vue'
import FocusView from '@/components/FocusView.vue'
import KindPicker from '@/components/KindPicker.vue'
import RankList from '@/components/RankList.vue'
import SwipeCard from '@/components/SwipeCard.vue'
import SyncProgress from '@/components/SyncProgress.vue'
import { artwork } from '@/lib/describe'
import { haptic } from '@/lib/haptic'
import { kindOf } from '@/lib/kind'
import { nextMatch, setKey } from '@/lib/pairing'
import type { Mode } from '@/lib/types'
import { floppyMessages } from '@/services/floppy'
import { useDetailsStore } from '@/stores/details'
import { useRankingStore } from '@/stores/ranking'
import { useSheetStore } from '@/stores/sheet'

const ranking = useRankingStore()
const pages = useDetailsStore()
const sheet = useSheetStore()
const current = ref<string[]>([])
/** Bumped for each match, so that a film drawn twice gets a fresh card. */
const round = ref(0)
/** The next match, drawn ahead so that its pages and pictures are ready. */
let upcoming: string[] = []

const byId = computed(() => new Map(ranking.ranked.map((m) => [m.id, m])))
const films = computed(() => current.value.flatMap((id) => byId.value.get(id) ?? []))

// Load the pages of the films on screen.
watch(current, (ids) => ids.forEach((id) => void pages.load(id)))

function draw() {
  round.value++
  const inPool = new Set(ranking.pool.map((m) => m.id))
  const ready = upcoming.length === ranking.mode && upcoming.every((id) => inPool.has(id))
  current.value = byRank(ready ? upcoming : pickIds(ranking.pool))
  prepare()
}

/** Best first: the starting order of a top 3, and which duel card is on top. */
function byRank(ids: string[]) {
  return ranking.ranked.filter((m) => ids.includes(m.id)).map((m) => m.id)
}

function pickIds(titles: typeof ranking.visible) {
  if (ranking.mode === 'cup') return []
  return nextMatch(titles, ranking.matches, ranking.mode, ranking.skipped)?.map((m) => m.id) ?? []
}

function prepare() {
  upcoming = pickIds(ranking.pool.filter((m) => !current.value.includes(m.id)))
  upcoming.forEach((id) => void preload(id))
}

async function preload(id: string) {
  await pages.load(id)
  const film = byId.value.get(id)
  if (!film) return
  const src =
    ranking.mode === 2 ? artwork(film, pages.cache[id]?.details, pages.failed[id]) : film.poster
  if (src) new Image().src = src
}

// Keep the films on screen across background syncs unless they disappear.
watch(
  () => [ranking.mode, ranking.kind, ranking.scope, ranking.movies] as const,
  ([mode, , scope], previous) => {
    if (mode === 'cup') return
    const shown = films.value
    const rescoped = previous && scope !== previous[2]
    if (rescoped || shown.length !== mode || kindOf(shown[0].id) !== ranking.kind) draw()
  },
  { immediate: true },
)

/** Duel: the chosen film beats the other one. */
function choose(id: string) {
  haptic()
  ranking.record([id, ...current.value.filter((other) => other !== id)])
  draw()
}

/** Duel: neither film beats the other. */
function tie() {
  haptic()
  ranking.record([...current.value], true)
  draw()
}

/** Top 3: the list, as ordered by the user, is one three-player match. */
function validate() {
  haptic()
  ranking.record([...current.value])
  draw()
}

/** Swiping a card away means the other film wins. */
function reject(id: string) {
  const other = current.value.find((c) => c !== id)
  if (other) choose(other)
}

/** Best and worst of five: already in order. */
function answer(ids: string[]) {
  haptic()
  ranking.record(ids)
  draw()
}

/** A duel can be answered from the page of either title. */
function open(id: string) {
  const pick = () => current.value.includes(id) && choose(id)
  sheet.open(id, ranking.mode === 2 ? pick : undefined)
}

function skip() {
  ranking.skipped.add(setKey(current.value))
  draw()
}

function undo() {
  const previous = ranking.undo()
  if (!previous) return
  ranking.mode = previous.length as Mode
  ranking.kind = kindOf(previous[0])
  round.value++
  current.value = previous
  prepare()
}
</script>

<template>
  <section class="compare">
    <FocusView v-if="ranking.focus" />

    <header v-else class="filters">
      <KindPicker />
      <select v-model="ranking.scope" class="kinds" aria-label="Titles">
        <option :value="0">All</option>
        <option :value="20">Top 20</option>
        <option :value="50">Top 50</option>
      </select>
      <div class="segmented pills" role="group" aria-label="Match type">
        <button :aria-pressed="ranking.mode === 2" @click="ranking.mode = 2">1v1</button>
        <button :aria-pressed="ranking.mode === 3" @click="ranking.mode = 3">Top 3</button>
        <button :aria-pressed="ranking.mode === 5" @click="ranking.mode = 5">Best/Worst</button>
        <button :aria-pressed="ranking.mode === 'cup'" @click="ranking.mode = 'cup'">Cup</button>
      </div>
    </header>

    <template v-if="!ranking.focus">
      <CupView v-if="ranking.mode === 'cup'" />

      <template v-else-if="films.length === ranking.mode">
        <div v-if="ranking.mode === 2" class="deck">
          <SwipeCard
            v-for="film in films"
            :key="`${round}-${film.id}`"
            :film="film"
            :details="pages.cache[film.id]?.details"
            :unavailable="pages.failed[film.id]"
            @prefer="choose(film.id)"
            @reject="reject(film.id)"
            @open="open(film.id)"
          />
          <span class="versus" aria-hidden="true">VS</span>
        </div>
        <BestWorst
          v-else-if="ranking.mode === 5"
          :key="`five-${round}`"
          :films="films"
          @answer="answer"
          @open="open($event)"
        />
        <RankList
          v-else
          :key="round"
          :films="films"
          :details="(id) => pages.cache[id]?.details"
          @reorder="current = $event"
          @open="open($event)"
        />
        <div class="controls">
          <button class="round" aria-label="Undo" :disabled="!ranking.undoable.length" @click="undo">
            <svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
          </button>
          <button v-if="ranking.mode === 3" class="button validate" @click="validate">
            Validate
          </button>
          <button v-else-if="ranking.mode === 2" class="round" aria-label="Tie" @click="tie">
            <svg viewBox="0 0 24 24"><path d="M6 9h12M6 15h12" /></svg>
          </button>
          <button class="round" aria-label="Skip" @click="skip">
            <svg viewBox="0 0 24 24"><path d="M5 5l9 7-9 7zM19 5v14" /></svg>
          </button>
        </div>
      </template>

      <div v-else class="empty">
        <SyncProgress v-if="ranking.syncing" />
        <template v-else-if="ranking.error === 'not_connected'">
          <router-link class="button" to="/settings">Connect Floppy</router-link>
        </template>
        <template v-else>
          <p>{{ ranking.error ? floppyMessages[ranking.error] : 'Not enough titles' }}</p>
          <button class="button" @click="ranking.sync({ force: true })">Retry</button>
        </template>
      </div>
    </template>
  </section>
</template>
