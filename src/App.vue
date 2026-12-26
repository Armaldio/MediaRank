<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TitleSheet from './components/TitleSheet.vue'
import { useAuthStore } from './stores/auth'
import { useRankingStore } from './stores/ranking'

const auth = useAuthStore()
const ranking = useRankingStore()
const route = useRoute()
const router = useRouter()

watch(
  () => auth.user?.id,
  (id, previous) => {
    if (id) {
      ranking.claim(id)
      void ranking.sync({ check: true })
    } else if (previous) {
      ranking.release()
      void router.push('/login')
    }
  },
  { immediate: true },
)

/** Picks up films added in Floppy while the app was in the background. */
function refresh() {
  if (auth.user && document.visibilityState === 'visible') void ranking.sync()
}
onMounted(() => {
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', refresh)
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', refresh)
  window.removeEventListener('online', refresh)
})
</script>

<template>
  <main class="page">
    <router-view />
  </main>
  <TitleSheet v-if="auth.user" />
  <nav v-if="auth.user && !route.meta.guest" class="tabs">
    <router-link to="/">
      <svg viewBox="0 0 24 24"><path d="M4 5h6v14H4zM14 5h6v14h-6z" /></svg>
      Match
    </router-link>
    <router-link to="/rankings">
      <svg viewBox="0 0 24 24"><path d="M4 20v-7h4v7M10 20V4h4v16M16 20v-10h4v10" /></svg>
      Ranking
    </router-link>
    <router-link to="/progress">
      <svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>
      Progress
    </router-link>
    <router-link to="/profile">
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </svg>
      Profile
    </router-link>
    <router-link to="/settings">
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="3" />
        <path
          d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"
        />
      </svg>
      Settings
    </router-link>
  </nav>
</template>
