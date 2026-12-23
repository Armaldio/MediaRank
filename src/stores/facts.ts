import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { kindOf } from '@/lib/kind'
import { fetchFacts, type Facts } from '@/services/floppy'

const BATCH = 40

/**
 * Genres and makers that only Floppy's detail pages have. Fetched once per
 * title, when the profile is first opened, then kept on the device.
 */
export const useFactsStore = defineStore(
  'facts',
  () => {
    const facts = shallowRef<Record<string, Facts>>({})
    const loading = ref(false)
    /** Pages that could not be read, not asked again until the app restarts. */
    const failed = new Set<string>()

    async function load(ids: () => string[]) {
      if (loading.value) return
      loading.value = true
      try {
        for (;;) {
          const batch = ids()
            .filter((id) => !facts.value[id] && !failed.has(id))
            .slice(0, BATCH)
          if (!batch.length) return
          const fetched = await fetchFacts(batch)
          if (!fetched) return
          batch.filter((id) => !fetched[id]).forEach((id) => failed.add(id))
          facts.value = { ...facts.value, ...fetched }
        }
      } finally {
        loading.value = false
      }
    }

    function clear() {
      facts.value = {}
      failed.clear()
    }

    return { facts, loading, load, clear }
  },
  { persist: { pick: ['facts'] } },
)

/** Kinds whose makers or genres are not in the library listing. */
export const needsFacts = (id: string) => ['movie', 'game', 'boardgame'].includes(kindOf(id))
