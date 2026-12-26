<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FilmSheet from './FilmSheet.vue'
import { kindOf } from '@/lib/kind'
import { useDetailsStore } from '@/stores/details'
import { useRankingStore } from '@/stores/ranking'
import { useSheetStore } from '@/stores/sheet'

const sheet = useSheetStore()
const ranking = useRankingStore()
const pages = useDetailsStore()
const route = useRoute()
const router = useRouter()

const film = computed(() => ranking.ranked.find((t) => t.id === sheet.top?.id))

/** Ranking a title alone needs a rival, and is pointless while it is under way. */
const rankable = computed(() => {
  const id = film.value?.id
  if (!id || (ranking.focus?.id === id && ranking.focus.rival)) return false
  return ranking.ranked.some((t) => t.id !== id && kindOf(t.id) === kindOf(id))
})

watch(
  () => film.value?.id,
  (id) => id && void pages.load(id),
)
// The browser's back button leaves the screen the page was opened from.
watch(() => route.path, sheet.close)
// The title left the library.
watch(
  () => sheet.top && !film.value,
  (gone) => gone && sheet.back(),
)

function choose() {
  const pick = sheet.top!.choose!
  sheet.close()
  pick()
}

function rank() {
  const { id } = film.value!
  sheet.close()
  ranking.rankOne(id)
  void router.push('/')
}
</script>

<template>
  <FilmSheet
    v-if="film"
    :key="sheet.turn"
    :film="film"
    :details="pages.cache[film.id]?.details"
    :choosable="!!sheet.top?.choose"
    :rankable="rankable"
    :nested="sheet.depth > 1"
    @close="sheet.back"
    @choose="choose"
    @rank="rank"
  />
</template>
