<script setup lang="ts">
import { computed, ref } from 'vue'
import KindPicker from '@/components/KindPicker.vue'
import Poster from '@/components/Poster.vue'
import { formatValue } from '@/lib/rating'
import { useRankingStore } from '@/stores/ranking'
import { useSheetStore } from '@/stores/sheet'

const ranking = useRankingStore()
const sheet = useSheetStore()
const search = ref('')

const rows = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  // Positions are assigned before filtering so a search keeps the real rank.
  return ranking.visible
    .map((film, i) => ({ film, position: i + 1 }))
    .filter(({ film }) => film.title.toLocaleLowerCase().includes(query))
})
</script>

<template>
  <section>
    <div class="toolbar">
      <KindPicker />
      <input v-model="search" class="input" type="search" placeholder="Search" aria-label="Search" />
    </div>

    <ol class="list">
      <li
        v-for="{ film, position } in rows"
        :key="film.id"
        class="row"
        role="button"
        tabindex="0"
        @click="sheet.open(film.id)"
        @keydown.enter="sheet.open(film.id)"
      >
        <span class="position">{{ position }}</span>
        <span class="thumb"><Poster :src="film.poster?.replace('/w500/', '/w185/') ?? null" :title="film.title" /></span>
        <span class="info">
          <span class="row-title">{{ film.title }}</span>
          <span class="muted">
            {{ [film.year, film.score !== null && `★ ${film.score}`].filter(Boolean).join(' · ') }}
          </span>
        </span>
        <strong class="value">{{ formatValue(film) }}</strong>
      </li>
    </ol>
    <p v-if="!rows.length" class="empty">Nothing here</p>
  </section>
</template>
