<script setup lang="ts">
import { computed, ref } from 'vue'
import KindPicker from '@/components/KindPicker.vue'
import Poster from '@/components/Poster.vue'
import { isUnranked } from '@/lib/rating'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
const search = ref('')
const tab = ref<'ranked' | 'unranked'>('ranked')

const rows = computed(() => {
  const list = ranking.visible.filter((m) => isUnranked(m) === (tab.value === 'unranked'))
  const query = search.value.trim().toLocaleLowerCase()
  // Positions are assigned before filtering so a search keeps the real rank.
  return list
    .map((film, i) => ({ film, position: i + 1 }))
    .filter(({ film }) => film.title.toLocaleLowerCase().includes(query))
})
const unrankedCount = computed(() => ranking.visible.filter(isUnranked).length)
</script>

<template>
  <section>
    <div class="toolbar">
      <KindPicker />
      <div class="segmented">
        <button :aria-pressed="tab === 'ranked'" @click="tab = 'ranked'">Ranked</button>
        <button :aria-pressed="tab === 'unranked'" @click="tab = 'unranked'">
          Unranked {{ unrankedCount || '' }}
        </button>
      </div>
      <input v-model="search" class="input" type="search" placeholder="Search" aria-label="Search" />
    </div>

    <ol class="list">
      <li v-for="{ film, position } in rows" :key="film.id" class="row">
        <span class="position">{{ tab === 'ranked' ? position : '–' }}</span>
        <span class="thumb"><Poster :src="film.poster?.replace('/w500/', '/w185/') ?? null" :title="film.title" /></span>
        <span class="info">
          <span class="row-title">{{ film.title }}</span>
          <span class="muted">
            {{ [film.year, film.score !== null && `★ ${film.score}`].filter(Boolean).join(' · ') }}
          </span>
        </span>
        <strong v-if="tab === 'ranked'" class="value">{{ film.value.toFixed(1) }}</strong>
      </li>
    </ol>
    <p v-if="!rows.length" class="empty">Nothing here</p>
  </section>
</template>
