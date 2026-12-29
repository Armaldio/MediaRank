import { STABLE_AFTER } from './progress'
import type { RankedMovie } from './rating'
import type { Match, Mode } from './types'

/** How many titles are drawn from at random, among equally wanted ones. */
const NEIGHBOURS = 8

/** Opponents within one Floppy point of the anchor are all close enough. */
const CLOSE = 2.5

/** Skips after which a title no longer jumps the queue. */
const SKIPS_ALLOWED = 2

/** Screens before a title may come back, when the library is large enough. */
const COOLDOWN = 10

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
  return (reach * title.sigma * recency(title, now)) / (1 + title.settled)
}

/**
 * Who goes first, whatever the `priority`: never compared, then not settled yet,
 * then the rest.
 */
export function tier(title: RankedMovie) {
  if (title.settled === 0) return 0
  return title.settled < STABLE_AFTER ? 1 : 2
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

/** How often each title was part of a skipped set. */
function skipCounts(skipped: ReadonlySet<string>) {
  const counts = new Map<string, number>()
  for (const key of skipped) {
    for (const id of key.split('|')) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

/**
 * The titles of the last matches and skips among `movies`: they wait before coming
 * back. Fewer screens in a small selection, so that half of it stays available.
 */
function cooling(movies: RankedMovie[], matches: Match[], size: Mode, skipped: ReadonlySet<string>) {
  const span = Math.min(COOLDOWN, Math.floor(movies.length / (2 * size)))
  if (!span) return new Set<string>()
  const here = new Set(movies.map((m) => m.id))
  const last = (screens: string[][]) =>
    screens.filter((ids) => ids.some((id) => here.has(id))).slice(-span)
  return new Set(
    [
      ...last(matches.map((m) => m.ranking)),
      ...last([...skipped].map((key) => key.split('|'))),
    ].flat(),
  )
}

/**
 * Picks the titles of the next match, avoiding sets already played or skipped.
 *
 * Titles just shown wait (see `cooling`). Among the others, the first one comes
 * from the lowest `tier` there is, the most wanted first (see `priority`). Its opponents are of similar strength and, among those, the
 * least compared, so that one match often places two new titles.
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
  const recent = cooling(movies, matches, size, skipped)
  const skips = skipCounts(skipped)
  const wanted = new Map(movies.map((m) => [m.id, priority(m, now)]))
  const fresh = new Map(movies.map((m) => [m.id, recency(m, now)]))
  // A title the user keeps skipping is probably one they cannot judge.
  const rank = new Map(
    movies.map((m) => [m.id, (skips.get(m.id) ?? 0) < SKIPS_ALLOWED ? tier(m) : 2]),
  )
  const group = (m: RankedMovie) => (recent.has(m.id) ? 3 : 0) + rank.get(m.id)!

  const anchors = shuffle(movies, random).sort(
    (a, b) => group(a) - group(b) || wanted.get(b.id)! - wanted.get(a.id)!,
  )
  // Choose among a few of the best anchors so the order is not predictable.
  const head = shuffle(
    anchors.slice(0, NEIGHBOURS).filter((m) => group(m) === group(anchors[0])),
    random,
  )

  for (const anchor of [...head, ...anchors.filter((m) => !head.includes(m))]) {
    const distance = (m: RankedMovie) => Math.abs(m.mu - anchor.mu)
    // Lower is better: not just shown, then how far in Floppy points, then how compared.
    const fit = (m: RankedMovie) =>
      (recent.has(m.id) ? 1000 : 0) +
      Math.max(1, Math.ceil(distance(m) / CLOSE)) * 3 +
      rank.get(m.id)!
    const others = shuffle(
      movies.filter((m) => m.id !== anchor.id),
      random,
    ).sort((a, b) => fit(a) - fit(b) || fresh.get(b.id)! - fresh.get(a.id)!)

    for (let attempt = 0; attempt < 12; attempt++) {
      const set = [anchor]
      while (set.length < size) {
        const left = others.filter((m) => !set.includes(m))
        const best = left.filter((m) => fit(m) === fit(left[0])).slice(0, NEIGHBOURS)
        // Once the best ones have all been played together, anyone will do.
        set.push(pick(attempt < 6 ? best : left, random))
      }
      if (!played.has(setKey(set.map((m) => m.id)))) return shuffle(set, random)
    }
  }

  // Everything has been played: replaying is still useful.
  return shuffle(movies, random).slice(0, size)
}
