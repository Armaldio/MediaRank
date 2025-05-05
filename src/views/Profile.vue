<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '../stores/auth'
import UserStats from '../components/profile/UserStats.vue'

const authStore = useAuthStore()
const user = computed(() => authStore.user)
</script>

<template>
  <div class="profile-page">
    <div class="container">
      <div class="profile-header">
        <h1 class="profile-title">Your Profile</h1>
        <p class="profile-email">{{ user?.email }}</p>
      </div>
      
      <UserStats />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.profile-page {
  max-width: 800px;
  margin: 0 auto;
}

.profile-header {
  margin-bottom: var(--spacing-4);
  padding-bottom: var(--spacing-3);
  border-bottom: 1px solid var(--color-surface-variant);
}

.profile-title {
  font-size: 2rem;
  margin-bottom: var(--spacing-1);
  color: var(--color-primary);
}

.profile-email {
  color: var(--color-text-secondary);
}
</style>