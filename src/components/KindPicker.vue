<script setup lang="ts">
import { kindLabels } from '@/lib/kind'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
</script>

<template>
  <div v-if="ranking.kinds.length > 1" class="segmented pills" role="group" aria-label="Type">
    <button
      v-for="kind in ranking.kinds"
      :key="kind"
      :aria-pressed="ranking.kind === kind"
      @click="ranking.kind = kind"
    >
      {{ kindLabels[kind] }}
    </button>
  </div>
</template>
