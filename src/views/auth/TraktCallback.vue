<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import traktService from '../../services/trakt'
import { useToast } from 'vue-toastification'

const router = useRouter()
const toast = useToast()

onMounted(async () => {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const state = params.get('state')

  if (!code || !state) {
    toast.error('Invalid callback parameters')
    router.push('/settings')
    return
  }

  const success = await traktService.processCallback(code, state)
  if (success) {
    toast.success('Successfully connected to Trakt.tv!')
    await traktService.syncWatchHistory()
  }

  router.push('/settings')
})
</script>

<template>
  <div class="callback-page">
    <div class="loading-message">
      <h2>Connecting to Trakt.tv...</h2>
      <p>Please wait while we complete the authentication process.</p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.callback-page {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: var(--spacing-3);
}

.loading-message {
  h2 {
    color: var(--color-primary);
    margin-bottom: var(--spacing-2);
  }

  p {
    color: var(--color-text-secondary);
  }
}
</style>