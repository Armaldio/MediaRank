<script setup lang="ts">
import ComparisonView from '../components/ranking/ComparisonView.vue'
</script>

<template>
  <div class="compare-page">
    <ComparisonView />
  </div>
</template>

<style scoped lang="scss">
.compare-page {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-background);
  overflow: hidden;
}
</style>
