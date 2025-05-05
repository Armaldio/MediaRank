<script setup lang="ts">
import TraktSettings from '../components/settings/TraktSettings.vue'
import AppSettings from '../components/settings/AppSettings.vue'
</script>

<template>
  <div class="settings-page">
    <div class="container">
      <h1 class="settings-title">Settings</h1>
      
      <TraktSettings />
      <AppSettings />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.settings-page {
  max-width: 800px;
  margin: 0 auto;
}

.settings-title {
  font-size: 2rem;
  margin-bottom: var(--spacing-4);
  color: var(--color-primary);
}
</style>