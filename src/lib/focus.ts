import type { RankedMovie } from './rating'

/** Duels aimed at one title, until its value holds still. Kept on this device only. */
export interface Focus {
  id: string
  /** Who it meets now, or null once it is over. */
  rival: string | null
  /** Its value before the first duel. */
  start: number
  duels: { matchId: string; rival: string; value: number }[]
  skipped: string[]
}

/*
 * Set by simulating libraries of 30 to 600 titles: more duels than this did not
 * bring the value any closer to the true one.
 */
const MIN_DUELS = 5
const MAX_DUELS = 12
/** How many of the last duels must leave the value in place… */
const STEADY_DUELS = 3
/** …which means within this many points of each other. */
const STEADY_SPAN = 1
/** Drawn at random among this many of the closest titles. */
const CLOSEST = 3

/** Whether the value has stopped moving, or enough has been asked. */
export function isSettled({ start, duels }: Focus) {
  if (duels.length >= MAX_DUELS) return true
  if (duels.length < MIN_DUELS) return false
  const last = [start, ...duels.map((d) => d.value)].slice(-STEADY_DUELS - 1)
  return Math.max(...last) - Math.min(...last) <= STEADY_SPAN
}

/**
 * A duel teaches most against a title of similar strength. Each one is met once.
 * `titles` are those of the same kind as the target.
 */
function pickRival(focus: Focus, titles: RankedMovie[], random: () => number) {
  const target = titles.find((t) => t.id === focus.id)
  if (!target) return null
  const out = new Set([focus.id, ...focus.skipped, ...focus.duels.map((d) => d.rival)])
  const closest = titles
    .filter((t) => !out.has(t.id))
    .sort((a, b) => Math.abs(a.mu - target.mu) - Math.abs(b.mu - target.mu))
    .slice(0, CLOSEST)
  return closest[Math.floor(random() * closest.length)]?.id ?? null
}

export function startFocus(
  target: RankedMovie,
  titles: RankedMovie[],
  random: () => number = Math.random,
): Focus {
  const focus = { id: target.id, rival: null, start: target.value, duels: [], skipped: [] }
  return { ...focus, rival: pickRival(focus, titles, random) }
}

/** `titles` and `value` are those after the duel. */
export function afterDuel(
  focus: Focus,
  matchId: string,
  value: number,
  titles: RankedMovie[],
  random: () => number = Math.random,
): Focus {
  const duels = [...focus.duels, { matchId, rival: focus.rival!, value }]
  const next = { ...focus, duels }
  return { ...next, rival: isSettled(next) ? null : pickRival(next, titles, random) }
}

export function skipRival(
  focus: Focus,
  titles: RankedMovie[],
  random: () => number = Math.random,
): Focus {
  const next = { ...focus, skipped: [...focus.skipped, focus.rival!] }
  return { ...next, rival: pickRival(next, titles, random) }
}

/** Back to the last duel, with the same rival. */
export function undoDuel(focus: Focus): Focus {
  const last = focus.duels.at(-1)
  return last ? { ...focus, duels: focus.duels.slice(0, -1), rival: last.rival } : focus
}
