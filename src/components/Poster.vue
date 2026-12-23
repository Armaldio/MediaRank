<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ src: string | null; title: string }>()
/** Sends CORS headers, which lets the service worker cache posters cheaply. */
const TMDB = 'https://image.tmdb.org/'
const failed = ref(false)
watch(
  () => props.src,
  () => (failed.value = false),
)
</script>

<template>
  <img
    v-if="src && !failed"
    class="poster"
    :src="src"
    :alt="title"
    loading="lazy"
    :crossorigin="src.startsWith(TMDB) ? 'anonymous' : undefined"
    @error="failed = true"
  />
  <span v-else class="poster poster-empty">{{ title }}</span>
</template>
