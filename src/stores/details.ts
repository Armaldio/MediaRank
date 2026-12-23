import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fetchDetails, type Details } from '@/services/floppy'

const FRESH_FOR = 24 * 3600_000
const KEPT = 150

type Entry = { details: Details; at: number }

/** Film pages, loaded when a film comes up and kept for offline use. */
export const useDetailsStore = defineStore(
  'details',
  () => {
    const cache = ref<Record<string, Entry>>({})
    const loading = new Set<string>()

    async function load(film: string) {
      const known = cache.value[film]
      if (loading.has(film) || (known && Date.now() - known.at < FRESH_FOR)) return
      loading.add(film)
      try {
        const details = await fetchDetails(film)
        if (!details) return
        const entries = Object.entries({ ...cache.value, [film]: { details, at: Date.now() } })
        cache.value = Object.fromEntries(entries.sort((a, b) => b[1].at - a[1].at).slice(0, KEPT))
      } finally {
        loading.delete(film)
      }
    }

    function clear() {
      cache.value = {}
    }

    return { cache, load, clear }
  },
  { persist: { pick: ['cache'] } },
)
