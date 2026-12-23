<script setup lang="ts">
import { computed, ref } from 'vue'
import Poster from './Poster.vue'
import type { RankedMovie } from '@/lib/rating'
import type { Details } from '@/services/floppy'

defineProps<{ film: RankedMovie; details?: Details }>()
const emit = defineEmits<{ prefer: []; reject: []; open: [] }>()

/** Horizontal distance, in pixels, from which a swipe counts. */
const THRESHOLD = 90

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
    <img v-if="details?.backdrop" class="swipe-back" :src="details.backdrop" alt="" />
    <div class="swipe-poster"><Poster :src="film.poster" :title="film.title" /></div>
    <div class="swipe-text">
      <h2>{{ film.title }}</h2>
      <p class="muted">
        {{
          [
            details?.releaseDate?.slice(0, 4) ?? film.year,
            details?.runtime,
            film.score !== null && `★ ${film.score}`,
          ]
            .filter(Boolean)
            .join(' · ')
        }}
      </p>
      <template v-if="details">
        <p v-if="details.genres.length" class="genres">{{ details.genres.join(' · ') }}</p>
        <p v-if="details.directors.length"><b>{{ details.directors.join(', ') }}</b></p>
        <p class="muted">{{ details.cast.slice(0, 3).map((p) => p.name).join(', ') }}</p>
        <p class="synopsis">{{ details.synopsis }}</p>
      </template>
    </div>
    <span class="stamp yes" :style="{ opacity: Math.max(0, x / THRESHOLD) }">✓</span>
    <span class="stamp no" :style="{ opacity: Math.max(0, -x / THRESHOLD) }">✕</span>
  </article>
</template>
