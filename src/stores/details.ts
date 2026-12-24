import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fetchDetails, type Details } from '@/services/floppy'

const FRESH_FOR = 24 * 3600_000
const KEPT = 150

type Entry = { details: Details; at: number }

/** Film pages, loaded when a film comes up and kept for offline use. */
localStorage.removeItem('details')
localStorage.removeItem('details-2')

export const useDetailsStore = defineStore(
  'details',
  () => {
    const cache = ref<Record<string, Entry>>({})
    const loading = new Map<string, Promise<void>>()
    /** Pages that could not be fetched, so that cards stop waiting for them. */
    const failed = ref<Record<string, boolean>>({})

    async function fetchPage(film: string) {
      const details = await fetchDetails(film)
      failed.value[film] = !details
      if (!details) return
      const entries = Object.entries({ ...cache.value, [film]: { details, at: Date.now() } })
      cache.value = Object.fromEntries(entries.sort((a, b) => b[1].at - a[1].at).slice(0, KEPT))
    }

    /** Resolves once the page is in the cache, or has failed. */
    function load(film: string): Promise<void> {
      const known = cache.value[film]
      if (known && Date.now() - known.at < FRESH_FOR) return Promise.resolve()
      let request = loading.get(film)
      if (!request) {
        request = fetchPage(film).finally(() => loading.delete(film))
        loading.set(film, request)
      }
      return request
    }

    function clear() {
      cache.value = {}
      failed.value = {}
    }

    return { cache, failed, load, clear }
  },
  // The key changes with the shape of a page, so that old ones are not read.
  { persist: { key: 'details-3', pick: ['cache'] } },
)
