<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ src: string | null; title: string }>()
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
    @error="failed = true"
  />
  <span v-else class="poster poster-empty">{{ title }}</span>
</template>
