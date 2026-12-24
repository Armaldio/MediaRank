<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { artwork, people, summary } from '@/lib/describe'
import { reminder } from '@/lib/memory'
import { isValued, type RankedMovie } from '@/lib/rating'
import type { Details } from '@/services/floppy'
import { useRankingStore } from '@/stores/ranking'

const props = defineProps<{ film: RankedMovie; details?: Details; unavailable?: boolean }>()
const emit = defineEmits<{ prefer: []; reject: []; open: [] }>()

/** Horizontal distance, in pixels, from which a swipe counts. */
const THRESHOLD = 90

const ranking = useRankingStore()

const broken = ref(false)
const loaded = ref(false)
const art = computed(() =>
  broken.value ? props.film.poster : artwork(props.film, props.details, props.unavailable),
)
watch(art, () => (loaded.value = false))

const x = ref(0)
const dragging = ref(false)
const leaving = ref(false)
let origin: { x: number; y: number } | null = null
let moved = false

const style = computed(() => ({
  transform: `translateX(${x.value}px) rotate(${x.value / 30}deg)`,
  transition: dragging.value ? 'none' : 'transform 0.2s ease-out',
}))

function down(event: PointerEvent) {
  if (leaving.value || !event.isPrimary) return
  origin = { x: event.clientX, y: event.clientY }
  moved = false
  dragging.value = true
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function move(event: PointerEvent) {
  if (!origin) return
  x.value = event.clientX - origin.x
  if (Math.hypot(x.value, event.clientY - origin.y) > 8) moved = true
}

function up() {
  if (!origin) return
  origin = null
  dragging.value = false
  if (!moved) return emit('open')
  if (Math.abs(x.value) < THRESHOLD) return void (x.value = 0)
  const preferred = x.value > 0
  leaving.value = true
  x.value = Math.sign(x.value) * window.innerWidth * 1.2
  setTimeout(() => {
    if (preferred) emit('prefer')
    else emit('reject')
  }, 180)
}

function cancel() {
  origin = null
  dragging.value = false
  x.value = 0
}
</script>

<template>
  <article
    class="swipe"
    :class="{ moved: x !== 0 }"
    :style="style"
    tabindex="0"
    role="button"
    :aria-label="film.title"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @keydown.enter="emit('open')"
  >
    <img
      v-if="art"
      class="swipe-art"
      :class="{ loaded, portrait: art === film.poster }"
      :src="art"
      alt=""
      @load="loaded = true"
      @error="broken = true"
    />
    <span v-if="!ranking.hideScores && isValued(film)" class="badge">
      {{ film.value.toFixed(1) }}
      <small v-if="film.score !== null">★ {{ film.score }}</small>
    </span>
    <div class="swipe-text">
      <h2>{{ film.title }}</h2>
      <p class="meta">
        {{ summary(film, details) }}
      </p>
      <p v-if="reminder(film)" class="memory">{{ reminder(film) }}</p>
      <template v-if="details">
        <ul class="chips">
          <li v-for="genre in details.genres.slice(0, 3)" :key="genre">{{ genre }}</li>
        </ul>
        <p class="cast-line">{{ people(film, details) }}</p>
        <p class="synopsis">{{ details.synopsis }}</p>
      </template>
    </div>
    <span class="stamp yes" :style="{ opacity: Math.max(0, x / THRESHOLD) }">✓</span>
    <span class="stamp no" :style="{ opacity: Math.max(0, -x / THRESHOLD) }">✕</span>
  </article>
</template>
