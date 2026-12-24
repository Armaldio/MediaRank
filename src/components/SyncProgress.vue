<script setup lang="ts">
import { useRankingStore } from '@/stores/ranking'

const ranking = useRankingStore()
</script>

<template>
  <div class="sync">
    <!-- Without a total yet, the bar only shows that something is going on. -->
    <div
      class="track"
      :class="{ waiting: !ranking.progress }"
      role="progressbar"
      aria-label="Sync"
      :aria-valuenow="ranking.progress?.done"
      :aria-valuemax="ranking.progress?.total"
    >
      <span
        :style="
          ranking.progress && {
            width: `${(100 * ranking.progress.done) / ranking.progress.total}%`,
          }
        "
      />
    </div>
    <p class="muted">
      {{ ranking.progress ? `${ranking.progress.done} / ${ranking.progress.total}` : 'Syncing…' }}
    </p>
  </div>
</template>
