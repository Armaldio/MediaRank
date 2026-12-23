import { kindOf, type Kind } from './kind'
import { isUnranked, rateLibrary, type RankedMovie } from './rating'
import type { Match, Movie } from './types'

/** Matches from which a position is considered settled. */
export const STABLE_AFTER = 5

export function coverage(titles: RankedMovie[]) {
  return {
    total: titles.length,
    compared: titles.filter((t) => t.matches > 0).length,
    stable: titles.filter((t) => t.matches >= STABLE_AFTER).length,
  }
}

export type Unit = 'day' | 'week'

/** Start of the local day, or of its week (Monday). */
function startOf(date: Date, unit: Unit, back = 0) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const offset = unit === 'week' ? ((start.getDay() + 6) % 7) + back * 7 : back
  start.setDate(start.getDate() - offset)
  return start
}

/** Matches per day or week, oldest first, ending with the current one. */
export function activity(matches: Match[], unit: Unit, count: number, now = new Date()) {
  const buckets = Array.from({ length: count }, (_, i) => ({
    start: startOf(now, unit, count - 1 - i),
    count: 0,
  }))
  const byStart = new Map(buckets.map((b) => [b.start.getTime(), b]))
  for (const match of matches) {
    const bucket = byStart.get(startOf(new Date(match.createdAt), unit).getTime())
    if (bucket) bucket.count++
  }
  return buckets
}

export interface Move {
  title: RankedMovie
  /** Places gained (positive) or lost since then. */
  places: number
  valueBefore: number
}

/**
 * How the titles played since `since` moved. Positions are counted among the
 * titles of the kind that already had one, so that newcomers shift nobody.
 */
export function movers(
  movies: Movie[],
  matches: Match[],
  ranked: RankedMovie[],
  kind: Kind,
  since: Date,
): Move[] {
  const earlier = matches.filter((m) => new Date(m.createdAt) < since)
  const before = rateLibrary(movies, earlier).filter(
    (t) => kindOf(t.id) === kind && !isUnranked(t),
  )
  const then = new Map(before.map((t, i) => [t.id, { position: i, title: t }]))
  const now = ranked.filter((t) => then.has(t.id))
  const present = new Set(now.map((t) => t.id))
  const order = before.filter((t) => present.has(t.id))
  const oldPosition = new Map(order.map((t, i) => [t.id, i]))
  const played = new Set(
    matches.filter((m) => new Date(m.createdAt) >= since).flatMap((m) => m.ranking),
  )
  return now
    .map((title, position) => ({
      title,
      places: oldPosition.get(title.id)! - position,
      valueBefore: then.get(title.id)!.title.value,
    }))
    .filter((move) => played.has(move.title.id) && move.places !== 0)
    .sort((a, b) => b.places - a.places)
}
