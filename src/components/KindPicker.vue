<script setup lang="ts">
import { kindLabels } from '@/lib/kind'
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
</script>

<template>
  <select v-if="ranking.kinds.length > 1" v-model="ranking.kind" class="kinds" aria-label="Type">
    <option v-for="kind in ranking.kinds" :key="kind" :value="kind">{{ kindLabels[kind] }}</option>
  </select>
</template>
