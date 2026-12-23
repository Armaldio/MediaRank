<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FilmSheet from '@/components/FilmSheet.vue'
import KindPicker from '@/components/KindPicker.vue'
import Poster from '@/components/Poster.vue'
import SwipeCard from '@/components/SwipeCard.vue'
import { kindOf } from '@/lib/kind'
import { nextMatch, setKey } from '@/lib/pairing'
import type { Mode } from '@/lib/types'
import { floppyMessages } from '@/services/floppy'
import { useDetailsStore } from '@/stores/details'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
const pages = useDetailsStore()
/** Film whose full page is open. */
const opened = ref<string | null>(null)
const current = ref<string[]>([])
/** Bumped for each match, so that a film drawn twice gets a fresh card. */
const round = ref(0)
/** Ids tapped so far, best first (top 3 only). */
const picks = ref<string[]>([])
const skipped = new Set<string>()

const byId = computed(() => new Map(ranking.ranked.map((m) => [m.id, m])))
const films = computed(() => current.value.flatMap((id) => byId.value.get(id) ?? []))

// Load the pages of the films on screen.
watch(current, (ids) => ids.forEach((id) => void pages.load(id)))

function draw() {
  round.value++
  picks.value = []
  const next = nextMatch(ranking.visible, ranking.matches, ranking.mode, skipped)
  current.value = next?.map((m) => m.id) ?? []
}

// Keep the films on screen across background syncs unless they disappear.
watch(
  () => [ranking.mode, ranking.kind, ranking.movies] as const,
  () => {
    const shown = films.value
    if (shown.length !== ranking.mode || kindOf(shown[0].id) !== ranking.kind) draw()
  },
  { immediate: true },
)

function choose(id: string) {
  if (ranking.mode === 2) {
    ranking.record([id, ...current.value.filter((other) => other !== id)])
    return draw()
  }
  if (picks.value.includes(id)) {
    picks.value = picks.value.filter((p) => p !== id)
    return
  }
  picks.value.push(id)
  // The third place is implied by the first two.
  if (picks.value.length === 2) {
    ranking.record([...picks.value, ...current.value.filter((c) => !picks.value.includes(c))])
    draw()
  }
}

/** Swiping a card away means the other film wins. */
function reject(id: string) {
  const other = current.value.find((c) => c !== id)
  if (other) choose(other)
}

function chooseFromSheet() {
  const id = opened.value
  opened.value = null
  if (id) choose(id)
}

function skip() {
  skipped.add(setKey(current.value))
  draw()
}

function undo() {
  const previous = ranking.undo()
  if (!previous) return
  picks.value = []
  ranking.mode = previous.length as Mode
  ranking.kind = kindOf(previous[0])
  round.value++
  current.value = previous
}
</script>

<template>
  <section class="compare">
    <header class="filters">
      <KindPicker />
      <div class="segmented pills" role="group" aria-label="Match type">
        <button :aria-pressed="ranking.mode === 2" @click="ranking.mode = 2">1v1</button>
        <button :aria-pressed="ranking.mode === 3" @click="ranking.mode = 3">Top 3</button>
      </div>
    </header>

    <template v-if="films.length === ranking.mode">
      <div v-if="ranking.mode === 2" class="deck">
        <SwipeCard
          v-for="film in films"
          :key="`${round}-${film.id}`"
          :film="film"
          :details="pages.cache[film.id]?.details"
          @prefer="choose(film.id)"
          @reject="reject(film.id)"
          @open="opened = film.id"
        />
        <span class="versus" aria-hidden="true">VS</span>
      </div>
      <div v-else class="cards cards-3">
        <div v-for="film in films" :key="film.id" class="slot">
          <button class="card" :class="{ picked: picks.includes(film.id) }" @click="choose(film.id)">
            <span class="card-art">
              <Poster :src="film.poster" :title="film.title" />
              <span v-if="picks.includes(film.id)" class="place">{{
                picks.indexOf(film.id) + 1
              }}</span>
            </span>
            <span class="card-title">{{ film.title }}</span>
            <span class="muted">{{ film.year }}</span>
          </button>
          <button class="info-button" :aria-label="`About ${film.title}`" @click="opened = film.id">
            i
          </button>
        </div>
      </div>
      <div class="controls">
        <button class="round" aria-label="Undo" :disabled="!ranking.undoable.length" @click="undo">
          <svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
        </button>
        <button class="round" aria-label="Skip" @click="skip">
          <svg viewBox="0 0 24 24"><path d="M5 5l9 7-9 7zM19 5v14" /></svg>
        </button>
      </div>
    </template>

    <div v-else class="empty">
      <p v-if="ranking.syncing">Syncing…</p>
      <template v-else-if="ranking.error === 'not_connected'">
        <router-link class="button" to="/settings">Connect Floppy</router-link>
      </template>
      <template v-else>
        <p>{{ ranking.error ? floppyMessages[ranking.error] : 'Not enough titles' }}</p>
        <button class="button" @click="ranking.sync({ force: true })">Retry</button>
      </template>
    </div>
    <FilmSheet
      v-if="opened && byId.has(opened)"
      :key="opened"
      :film="byId.get(opened)!"
      :details="pages.cache[opened]?.details"
      :choosable="ranking.mode === 2"
      @close="opened = null"
      @choose="chooseFromSheet"
    />
  </section>
</template>
