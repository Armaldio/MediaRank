import type { RankedMovie } from './rating'
import type { Match, Mode } from './types'

/** How many of the closest-rated films are eligible as opponents. */
const NEIGHBOURS = 8

/** Days after which the bonus of a recent title has halved. */
const HALF_LIFE = 180

/** From 3 for a title finished today down to 1 for an old or undated one. */
export function recency(title: RankedMovie, now: number) {
  if (!title.watchedAt) return 1
  const days = Math.max(0, now - Date.parse(title.watchedAt)) / 86_400_000
  return 1 + 2 * 0.5 ** (days / HALF_LIFE)
}

/**
 * How much a match of this title is wanted. It is high when the title may still
 * reach the top (`mu + sigma`), is poorly placed yet (`sigma`, few matches) and
 * is fresh in memory.
 */
export function priority(title: RankedMovie, now: number) {
  const reach = Math.max(1, title.mu + title.sigma - 20)
  return (reach * title.sigma * recency(title, now)) / (1 + title.matches)
}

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
 * Picks the titles of the next match: the most wanted one (see `priority`)
 * against titles of similar strength, recent first among equals, avoiding sets
 * already played or skipped.
 */
export function nextMatch(
  movies: RankedMovie[],
  matches: Match[],
  size: Mode,
  skipped: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
  now: number = Date.now(),
): RankedMovie[] | null {
  if (movies.length < size) return null
  const played = new Set([...matches.map((m) => setKey(m.ranking)), ...skipped])
  const recent = new Set(matches.slice(-3).flatMap((m) => m.ranking))
  const wanted = new Map(movies.map((m) => [m.id, priority(m, now)]))
  const fresh = new Map(movies.map((m) => [m.id, recency(m, now)]))

  const anchors = shuffle(movies, random).sort(
    (a, b) =>
      Number(recent.has(a.id)) - Number(recent.has(b.id)) || wanted.get(b.id)! - wanted.get(a.id)!,
  )
  // Choose among a few of the best anchors so the order is not predictable.
  const head = shuffle(anchors.slice(0, NEIGHBOURS), random)

  for (const anchor of [...head, ...anchors.slice(NEIGHBOURS)]) {
    const byCloseness = movies
      .filter((m) => m.id !== anchor.id)
      .sort(
        (a, b) =>
          Math.abs(a.mu - anchor.mu) - Math.abs(b.mu - anchor.mu) ||
          fresh.get(b.id)! - fresh.get(a.id)!,
      )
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
