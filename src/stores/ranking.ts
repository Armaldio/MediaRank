import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { kindOf, KINDS, type Kind } from '@/lib/kind'
import type { Cup } from '@/lib/cup'
import type { Progress } from '@/lib/events'
import { startFocus, type Focus } from '@/lib/focus'
import { createRater } from '@/lib/rating'
import type { Match, Mode, Movie } from '@/lib/types'
import { uuid } from '@/lib/uuid'
import { fetchLibrary, type FloppyError } from '@/services/floppy'
import { supabase } from '@/services/supabase'
import { useDetailsStore } from './details'
import { useFactsStore } from './facts'

const STALE_AFTER = 5 * 60_000
/** Supabase returns at most this many rows per request. */
const PAGE = 1000

export const useRankingStore = defineStore(
  'ranking',
  () => {
    const owner = ref<string | null>(null)
    // Both lists are replaced, never edited in place: no deep reactivity needed.
    const movies = shallowRef<Movie[]>([])
    const matches = shallowRef<Match[]>([])
    /** Outbox: ids not yet uploaded, and ids not yet deleted server-side. */
    const pending = ref<string[]>([])
    const deleted = ref<string[]>([])
    const syncedAt = ref<number | null>(null)
    const mode = ref<Mode | 'cup'>(2)
    /** How far down the ranking matches are drawn from; 0 is everything. */
    const scope = ref(0)
    /** Judge without seeing any score on the match screens. */
    const hideScores = ref(false)
    /** The tournament in progress of each kind, on this device only. */
    const cups = ref<Partial<Record<Kind, Cup>>>({})
    /** The title being ranked on its own, if any, on this device only. */
    const focus = ref<Focus | null>(null)
    const chosenKind = ref<Kind>('movie')
    const revision = ref<string | null>(null)

    const syncing = ref(false)
    const progress = ref<Progress | null>(null)
    const error = ref<FloppyError | null>(null)
    /** Matches made in this session, for undo. */
    const undoable = ref<string[]>([])

    /** Sets passed over, until the app is reopened. */
    const skipped = new Set<string>()

    const rater = createRater()
    const ranked = computed(() => rater(movies.value, matches.value))
    const kinds = computed(() => KINDS.filter((k) => movies.value.some((m) => kindOf(m.id) === k)))
    /** The selected kind, or the first one the library actually has. */
    const kind = computed({
      get: () =>
        kinds.value.includes(chosenKind.value) ? chosenKind.value : (kinds.value[0] ?? 'movie'),
      set: (value: Kind) => (chosenKind.value = value),
    })
    const visible = computed(() => ranked.value.filter((m) => kindOf(m.id) === kind.value))

    /** The titles matches are drawn from. */
    const pool = computed(() =>
      scope.value ? visible.value.slice(0, scope.value) : visible.value,
    )

    function reset(userId: string | null) {
      useDetailsStore().clear()
      useFactsStore().clear()
      skipped.clear()
      cups.value = {}
      focus.value = null
      owner.value = userId
      movies.value = []
      matches.value = []
      pending.value = []
      deleted.value = []
      undoable.value = []
      syncedAt.value = null
      revision.value = null
      error.value = null
    }

    /** Signing out clears the device, unless matches still have to be uploaded. */
    function release() {
      if (!pending.value.length && !deleted.value.length) reset(null)
    }

    /** Local data belongs to one account. */
    function claim(userId: string) {
      if (owner.value !== userId) reset(userId)
    }

    async function syncLibrary(full: boolean) {
      const userId = owner.value
      const result = await fetchLibrary(
        full || !movies.value.length ? null : revision.value,
        (value) => (progress.value = value),
      )
      if (owner.value !== userId) return
      if ('error' in result) {
        error.value = result.error
        return
      }
      error.value = null
      if ('movies' in result) {
        movies.value = result.movies
        revision.value = result.revision
      }
      syncedAt.value = Date.now()
    }

    /** Uploads what this device did. */
    async function push() {
      const userId = owner.value
      if (!userId) return

      const outbox = matches.value.filter((m) => pending.value.includes(m.id))
      // In batches: an imported history can be long.
      for (let from = 0; from < outbox.length; from += PAGE) {
        const batch = outbox.slice(from, from + PAGE)
        const { error } = await supabase.from('matches').upsert(
          batch.map((m) => ({
            id: m.id,
            user_id: userId,
            ranking: m.ranking,
            tie: m.tie ?? false,
            created_at: m.createdAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        )
        if (error) throw error
        const sent = new Set(batch.map((m) => m.id))
        pending.value = pending.value.filter((id) => !sent.has(id))
      }

      // Read after the upload so that an undo made meanwhile is included.
      const removals = deleted.value.slice(0, 100)
      if (removals.length) {
        const { error } = await supabase.from('matches').delete().in('id', removals)
        if (error) throw error
        deleted.value = deleted.value.filter((id) => !removals.includes(id))
      }
    }

    /** Reads the whole history, to pick up what other devices did. */
    async function pull() {
      const userId = owner.value
      if (!userId) return

      const remote: Match[] = []
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('matches')
          .select('id, ranking, tie, created_at')
          .order('created_at')
          .order('id')
          .range(from, from + PAGE - 1)
        if (error) throw error
        remote.push(
          ...data.map(({ created_at: createdAt, ...m }) => ({ ...m, createdAt })),
        )
        if (data.length < PAGE) break
      }
      if (owner.value !== userId) return

      const known = new Set(remote.map((m) => m.id))
      const gone = new Set(deleted.value)
      matches.value = [
        ...remote,
        ...matches.value.filter((m) => pending.value.includes(m.id) && !known.has(m.id)),
      ].filter((m) => !gone.has(m.id))
    }

    let queue = Promise.resolve()
    /** Serialised; a failure keeps the outbox for the next attempt. */
    function enqueue(job: () => Promise<void>) {
      queue = queue.then(job).catch((e) => console.warn('Match sync postponed', e))
      return queue
    }
    const pushMatches = () => enqueue(push)
    const syncMatches = () =>
      enqueue(async () => {
        await push()
        await pull()
      })

    async function syncLibraryIfDue(force: boolean, check: boolean) {
      const stale = !syncedAt.value || Date.now() - syncedAt.value > STALE_AFTER
      if (syncing.value || !(force || check || stale)) return
      syncing.value = true
      try {
        await syncLibrary(force)
      } finally {
        syncing.value = false
        progress.value = null
      }
    }

    /**
     * Matches are always flushed, even while a library sync is already running.
     * `check` asks Floppy now whether anything changed; `force` downloads it all.
     */
    async function sync({ force = false, check = false } = {}) {
      await Promise.all([syncMatches(), syncLibraryIfDue(force, check)])
    }

    function record(ranking: string[], tie = false) {
      const match = { id: uuid(), ranking, tie, createdAt: new Date().toISOString() }
      matches.value = [...matches.value, match]
      pending.value.push(match.id)
      undoable.value.push(match.id)
      void pushMatches()
      return match.id
    }

    /** Adds the duels of a file that are not here yet, and returns how many. */
    function importMatches(list: Match[]) {
      const known = new Set(matches.value.map((m) => m.id))
      const added = list.filter((m) => !known.has(m.id))
      const ids = new Set(added.map((m) => m.id))
      deleted.value = deleted.value.filter((id) => !ids.has(id))
      matches.value = [...matches.value, ...added].sort((a, b) =>
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
      )
      pending.value = [...pending.value, ...ids]
      void pushMatches()
      return added.length
    }

    function remove(id: string) {
      matches.value = matches.value.filter((m) => m.id !== id)
      pending.value = pending.value.filter((p) => p !== id)
      undoable.value = undoable.value.filter((p) => p !== id)
      deleted.value.push(id)
      void pushMatches()
    }

    function rankOne(id: string) {
      const target = ranked.value.find((t) => t.id === id)
      if (!target) return
      const titles = ranked.value.filter((t) => kindOf(t.id) === kindOf(id))
      chosenKind.value = kindOf(id)
      focus.value = startFocus(target, titles)
    }

    /** Removes the last match of this session and returns its films. */
    function undo(): string[] | null {
      const id = undoable.value.pop()
      const match = matches.value.find((m) => m.id === id)
      if (!match) return null
      remove(match.id)
      return match.ranking
    }

    return {
      owner,
      movies,
      matches,
      pending,
      deleted,
      syncedAt,
      mode,
      scope,
      hideScores,
      cups,
      focus,
      rankOne,
      pool,
      chosenKind,
      revision,
      kind,
      kinds,
      visible,
      syncing,
      progress,
      error,
      undoable,
      skipped,
      ranked,
      claim,
      release,
      sync,
      record,
      importMatches,
      remove,
      undo,
    }
  },
  {
    persist: {
      pick: [
        'owner',
        'movies',
        'matches',
        'pending',
        'deleted',
        'syncedAt',
        'revision',
        'mode',
        'scope',
        'hideScores',
        'cups',
        'focus',
        'chosenKind',
      ],
    },
  },
)
