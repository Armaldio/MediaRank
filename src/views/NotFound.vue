<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

function goHome() {
  router.push('/')
}
</script>

<template>
  <div class="not-found">
    <div class="not-found-content">
      <h1 class="not-found-title">404</h1>
      <h2 class="not-found-subtitle">Page Not Found</h2>
      <p class="not-found-text">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <button class="btn btn-primary" @click="goHome">
        Go to Home
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.not-found {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: var(--spacing-3);
}

.not-found-content {
  max-width: 500px;
}

.not-found-title {
  font-size: 6rem;
  font-weight: 700;
  color: var(--color-primary);
  margin-bottom: var(--spacing-1);
}

.not-found-subtitle {
  font-size: 2rem;
  margin-bottom: var(--spacing-3);
}

.not-found-text {
  margin-bottom: var(--spacing-4);
  color: var(--color-text-secondary);
}
</style>