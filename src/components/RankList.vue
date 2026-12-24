<script setup lang="ts">
import { computed, ref } from 'vue'
import Poster from '@/components/Poster.vue'
import { haptic } from '@/lib/haptic'
import { summary } from '@/lib/describe'
import { move } from '@/lib/move'
import { reminder } from '@/lib/memory'
import { formatValue, type RankedMovie } from '@/lib/rating'
import type { Details } from '@/services/floppy'
import { useRankingStore } from '@/stores/ranking'

const props = defineProps<{ films: RankedMovie[]; details: (id: string) => Details | undefined }>()
const emit = defineEmits<{ reorder: [ids: string[]]; open: [id: string] }>()

/** Vertical distance, in pixels, under which a press is a tap. */
const TAP = 8

const ranking = useRankingStore()

const list = ref<HTMLElement>()
const drag = ref<{ id: string; from: number; dy: number; step: number } | null>(null)
let startY = 0
let moved = false

/** Position the dragged row would take if released now. */
const target = computed(() => {
  if (!drag.value) return 0
  const { from, dy, step } = drag.value
  return Math.min(props.films.length - 1, Math.max(0, from + Math.round(dy / step)))
})

/** Where each row is shown while dragging: the others make room. */
const preview = computed(() => {
  const ids = props.films.map((f) => f.id)
  return drag.value ? move(ids, drag.value.from, target.value) : ids
})

function style(id: string, index: number) {
  if (!drag.value) return undefined
  if (drag.value.id === id) return { transform: `translateY(${drag.value.dy}px)` }
  return { transform: `translateY(${(preview.value.indexOf(id) - index) * drag.value.step}px)` }
}

function down(event: PointerEvent, id: string, from: number) {
  if (drag.value || !event.isPrimary || event.button !== 0) return
  const [first, second] = list.value!.children as unknown as HTMLElement[]
  drag.value = { id, from, dy: 0, step: second.offsetTop - first.offsetTop }
  startY = event.clientY
  moved = false
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function follow(event: PointerEvent) {
  if (!drag.value || !event.isPrimary) return
  drag.value.dy = event.clientY - startY
  if (Math.abs(drag.value.dy) > TAP) moved = true
}

function release(event: PointerEvent) {
  if (!drag.value || !event.isPrimary) return
  const { id, from } = drag.value
  const to = target.value
  drag.value = null
  if (!moved) return emit('open', id)
  if (to === from) return
  haptic()
  emit('reorder', move(props.films.map((f) => f.id), from, to))
}

/** Arrow keys move the focused film, for those who cannot drag. */
function nudge(from: number, offset: number) {
  const to = from + offset
  if (to < 0 || to >= props.films.length) return
  emit('reorder', move(props.films.map((f) => f.id), from, to))
}
</script>

<template>
  <ol ref="list" class="rank-list" :class="{ sorting: drag }">
    <li
      v-for="(film, index) in films"
      :key="film.id"
      class="rank-row"
      :class="{ dragged: drag?.id === film.id }"
      :style="style(film.id, index)"
      tabindex="0"
      :aria-label="`${preview.indexOf(film.id) + 1}. ${film.title}`"
      @pointerdown="down($event, film.id, index)"
      @pointermove="follow"
      @pointerup="release"
      @pointercancel="drag = null"
      @keydown.enter="emit('open', film.id)"
      @keydown.up.prevent="nudge(index, -1)"
      @keydown.down.prevent="nudge(index, 1)"
    >
      <span class="rank-art">
        <Poster :src="film.poster" :title="film.title" />
        <span class="place">{{ preview.indexOf(film.id) + 1 }}</span>
      </span>
      <span class="rank-text">
        <span class="rank-title">{{ film.title }}</span>
        <span class="muted">
          {{ summary(film, details(film.id)) }}
        </span>
        <span v-if="reminder(film)" class="muted">{{ reminder(film) }}</span>
        <span v-if="!ranking.hideScores" class="rank-score">
          {{ formatValue(film) }}
          <small v-if="film.score !== null">★&nbsp;{{ film.score }}</small>
        </span>
        <span class="muted">{{ details(film.id)?.genres.slice(0, 3).join(', ') }}</span>
        <span class="rank-synopsis">{{ details(film.id)?.synopsis }}</span>
      </span>
      <svg class="grip" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 9h14M5 15h14" />
      </svg>
    </li>
  </ol>
</template>
