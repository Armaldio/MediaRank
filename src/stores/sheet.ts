import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

export interface Opened {
  id: string
  /** Set when the title is in the duel on screen: picks it as the winner. */
  choose?: () => void
}

/** The one title page of the app: any screen opens it, and it can open others on top. */
export const useSheetStore = defineStore('sheet', () => {
  const stack = shallowRef<Opened[]>([])
  const depth = computed(() => stack.value.length)
  const top = computed(() => stack.value.at(-1) ?? null)
  /** Bumped on each change, so that each page starts afresh. */
  const turn = ref(0)

  function set(next: Opened[]) {
    stack.value = next
    turn.value++
  }

  const open = (id: string, choose?: () => void) => set([...stack.value, { id, choose }])
  const back = () => set(stack.value.slice(0, -1))
  const close = () => set([])

  return { top, depth, turn, open, back, close }
})
