import type { RankedMovie } from './rating'
import type { Match, Mode } from './types'

/** How many of the closest-rated films are eligible as opponents. */
const NEIGHBOURS = 8

export const setKey = (ids: string[]) => [...ids].sort().join('|')

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Picks the films of the next match: the most uncertain film (where an answer
 * teaches the most) against films of similar strength, avoiding sets already
 * played or skipped.
 */
export function nextMatch(
  movies: RankedMovie[],
  matches: Match[],
  size: Mode,
  skipped: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): RankedMovie[] | null {
  if (movies.length < size) return null
  const played = new Set([...matches.map((m) => setKey(m.ranking)), ...skipped])
  const recent = new Set(matches.slice(-3).flatMap((m) => m.ranking))

  const anchors = shuffle(movies, random).sort(
    (a, b) => Number(recent.has(a.id)) - Number(recent.has(b.id)) || b.sigma - a.sigma,
  )
  // Choose among a few of the best anchors so the order is not predictable.
  const head = shuffle(anchors.slice(0, NEIGHBOURS), random)

  for (const anchor of [...head, ...anchors.slice(NEIGHBOURS)]) {
    const byCloseness = movies
      .filter((m) => m.id !== anchor.id)
      .sort((a, b) => Math.abs(a.mu - anchor.mu) - Math.abs(b.mu - anchor.mu))
    for (let attempt = 0; attempt < 12; attempt++) {
      const pool = byCloseness.slice(0, attempt < 6 ? NEIGHBOURS : byCloseness.length)
      const set = [anchor]
      while (set.length < size) {
        set.push(pick(pool.filter((m) => !set.includes(m)), random))
      }
      if (!played.has(setKey(set.map((m) => m.id)))) return shuffle(set, random)
    }
  }

  // Everything has been played: replaying is still useful.
  return shuffle(movies, random).slice(0, size)
}
