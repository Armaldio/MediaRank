<script setup lang="ts">
import { computed, ref } from 'vue'
import KindPicker from '@/components/KindPicker.vue'
import Poster from '@/components/Poster.vue'
import { kindOf } from '@/lib/kind'
import { formatValue } from '@/lib/rating'
import { activity, coverage, movers, STABLE_AFTER, type Move, type Unit } from '@/lib/progress'
import { useRankingStore } from '@/stores/ranking'
import { useSheetStore } from '@/stores/sheet'

const ranking = useRankingStore()
const sheet = useSheetStore()
const unit = ref<Unit>('day')
/** Bar whose count is spelled out. */
const picked = ref<number | null>(null)

const matches = computed(() =>
  ranking.matches.filter((m) => kindOf(m.ranking[0]) === ranking.kind),
)

const meters = computed(() => {
  const { total, compared, stable } = coverage(ranking.visible)
  return [
    { label: 'Compared', done: compared, total },
    { label: `Stable (${STABLE_AFTER}+ matches)`, done: stable, total },
  ].map((m) => ({ ...m, share: m.total ? (100 * m.done) / m.total : 0 }))
})
/** One decimal under 10 %, so that the first matches already show. */
const percent = (share: number) => `${share.toFixed(share > 0 && share < 10 ? 1 : 0)} %`

const bars = computed(() => activity(matches.value, unit.value, unit.value === 'day' ? 14 : 12))
const top = computed(() => Math.max(1, ...bars.value.map((b) => b.count)))
const date = (d: Date) => d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
const label = (i: number) => {
  const { start, count } = bars.value[i]
  return `${unit.value === 'week' ? 'Week of ' : ''}${date(start)}: ${count}`
}
function show(value: Unit) {
  unit.value = value
  picked.value = null
}

const moves = computed(() => {
  const since = new Date(Date.now() - 7 * 24 * 3600_000)
  return movers(ranking.movies, ranking.matches, ranking.visible, ranking.kind, since)
})
const groups = computed(() => {
  const up: Move[] = moves.value.filter((m) => m.places > 0).slice(0, 5)
  const down: Move[] = moves.value.filter((m) => m.places < 0).reverse().slice(0, 5)
  return [...up, ...down]
})
</script>

<template>
  <section class="stack">
    <div class="progress-head"><KindPicker /></div>

    <div class="panel">
      <div v-for="meter in meters" :key="meter.label" class="meter">
        <p class="meter-head">
          <span>{{ meter.label }}</span>
          <strong>{{ percent(meter.share) }}</strong>
        </p>
        <div
          class="track"
          role="meter"
          :aria-label="meter.label"
          :aria-valuenow="meter.done"
          aria-valuemin="0"
          :aria-valuemax="meter.total"
        >
          <span :style="{ width: `${meter.share}%` }" />
        </div>
        <p class="muted">{{ meter.done }} of {{ meter.total }} · {{ meter.total - meter.done }} left</p>
      </div>
    </div>

    <div class="panel">
      <div class="meter-head">
        <h2>{{ matches.length }} {{ matches.length === 1 ? 'match' : 'matches' }}</h2>
        <div class="segmented pills" role="group" aria-label="Period">
          <button :aria-pressed="unit === 'day'" @click="show('day')">Days</button>
          <button :aria-pressed="unit === 'week'" @click="show('week')">Weeks</button>
        </div>
      </div>
      <p class="muted" aria-live="polite">{{ label(picked ?? bars.length - 1) }}</p>
      <div class="bars">
        <button
          v-for="(bar, i) in bars"
          :key="bar.start.getTime()"
          class="bar"
          :class="{ picked: picked === i }"
          :aria-label="label(i)"
          @click="picked = i"
          @pointerenter="picked = i"
        >
          <span :style="{ height: `${(100 * bar.count) / top}%` }" />
        </button>
      </div>
      <p class="axis muted">
        <span>{{ date(bars[0].start) }}</span>
        <span>{{ date(bars[bars.length - 1].start) }}</span>
      </p>
    </div>

    <div class="panel">
      <h2>Last 7 days</h2>
      <ul v-if="groups.length" class="list">
        <li
          v-for="move in groups"
          :key="move.title.id"
          class="row"
          role="button"
          tabindex="0"
          @click="sheet.open(move.title.id)"
          @keydown.enter="sheet.open(move.title.id)"
        >
          <span class="thumb"><Poster :src="move.title.poster" :title="move.title.title" /></span>
          <span class="info">
            <span class="row-title">{{ move.title.title }}</span>
            <span class="muted">
              {{ move.valueBefore }} → {{ formatValue(move.title) }}
            </span>
          </span>
          <strong class="move" :class="move.places > 0 ? 'up' : 'down'">
            {{ move.places > 0 ? '▲' : '▼' }} {{ Math.abs(move.places) }}
          </strong>
        </li>
      </ul>
      <p v-else class="muted">No movement</p>
    </div>
  </section>
</template>
