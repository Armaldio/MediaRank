<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import NavBar from './components/layout/NavBar.vue'
import LoadingOverlay from './components/ui/LoadingOverlay.vue'

const router = useRouter()
const authStore = useAuthStore()
const isLoading = computed(() => authStore.isLoading)

onMounted(async () => {
  await authStore.initialize()
})
</script>

<template>
  <div class="app-container">
    <NavBar />
    <main class="main-content">
      <LoadingOverlay v-if="isLoading" />
      <router-view v-else />
    </main>
  </div>
</template>

<style lang="scss">
.app-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--color-background);
  color: var(--color-text);
}

.main-content {
  flex: 1;
  padding: 16px;
  position: relative;
  
  @media (min-width: 768px) {
    padding: 24px;
  }
  
  @media (min-width: 1024px) {
    padding: 32px;
  }
}
</style>