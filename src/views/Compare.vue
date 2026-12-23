<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Poster from '@/components/Poster.vue'
import { nextMatch, setKey } from '@/lib/pairing'
import type { Mode } from '@/lib/types'
import { floppyMessages } from '@/services/floppy'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
const current = ref<string[]>([])
/** Ids tapped so far, best first (top 3 only). */
const picks = ref<string[]>([])
const skipped = new Set<string>()

const byId = computed(() => new Map(ranking.ranked.map((m) => [m.id, m])))
const films = computed(() => current.value.flatMap((id) => byId.value.get(id) ?? []))

function draw() {
  picks.value = []
  const next = nextMatch(ranking.ranked, ranking.matches, ranking.mode, skipped)
  current.value = next?.map((m) => m.id) ?? []
}

// Keep the films on screen across background syncs unless they disappear.
watch(
  () => [ranking.mode, ranking.movies] as const,
  () => {
    if (films.value.length !== ranking.mode) draw()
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

function skip() {
  skipped.add(setKey(current.value))
  draw()
}

function undo() {
  const previous = ranking.undo()
  if (!previous) return
  picks.value = []
  ranking.mode = previous.length as Mode
  current.value = previous
}
</script>

<template>
  <section class="compare">
    <div class="segmented" role="group" aria-label="Match type">
      <button :aria-pressed="ranking.mode === 2" @click="ranking.mode = 2">Duel</button>
      <button :aria-pressed="ranking.mode === 3" @click="ranking.mode = 3">Top 3</button>
    </div>

    <template v-if="films.length === ranking.mode">
      <div class="cards" :class="`cards-${ranking.mode}`">
        <button
          v-for="film in films"
          :key="film.id"
          class="card"
          :class="{ picked: picks.includes(film.id) }"
          @click="choose(film.id)"
        >
          <span class="card-art">
            <Poster :src="film.poster" :title="film.title" />
            <span v-if="picks.includes(film.id)" class="place">{{
              picks.indexOf(film.id) + 1
            }}</span>
          </span>
          <span class="card-title">{{ film.title }}</span>
          <span class="muted">{{ film.year }}</span>
        </button>
      </div>
      <div class="actions">
        <button class="button ghost" :disabled="!ranking.undoable.length" @click="undo">Undo</button>
        <button class="button ghost" @click="skip">Skip</button>
      </div>
    </template>

    <div v-else class="empty">
      <p v-if="ranking.syncing">Syncing…</p>
      <template v-else-if="ranking.error === 'not_connected'">
        <router-link class="button" to="/settings">Connect Floppy</router-link>
      </template>
      <template v-else>
        <p>{{ ranking.error ? floppyMessages[ranking.error] : 'Not enough films' }}</p>
        <button class="button" @click="ranking.sync({ force: true })">Retry</button>
      </template>
    </div>
  </section>
</template>
