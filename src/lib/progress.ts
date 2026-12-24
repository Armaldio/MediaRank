import { familyOf, kindOf, type Kind } from './kind'
import { formatValue, rateLibrary, type RankedMovie } from './rating'
import type { Match, Movie } from './types'

/** Matches from which a position is considered settled. */
export const STABLE_AFTER = 5

export function coverage(titles: RankedMovie[]) {
  return {
    total: titles.length,
    compared: titles.filter((t) => t.matches > 0).length,
    stable: titles.filter((t) => t.settled >= STABLE_AFTER).length,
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
  /** As displayed. */
  valueBefore: string
}

/** How the titles of a kind played since `since` moved. */
export function movers(
  movies: Movie[],
  matches: Match[],
  ranked: RankedMovie[],
  kind: Kind,
  since: Date,
): Move[] {
  const earlier = matches.filter((m) => new Date(m.createdAt) < since)
  const before = new Map(
    rateLibrary(movies, earlier)
      .filter((t) => kindOf(t.id) === kind)
      .map((title, position) => [title.id, { title, position }]),
  )
  const recent = matches.filter((m) => new Date(m.createdAt) >= since).flatMap((m) => m.ranking)
  // A series also moves through the duels of its seasons.
  const played = new Set(recent)
  const families = new Set(recent.filter((id) => kindOf(id) === 'season').map(familyOf))
  return ranked
    .map((title, position) => ({
      title,
      places: before.get(title.id)!.position - position,
      valueBefore: formatValue(before.get(title.id)!.title),
    }))
    .filter(
      ({ title, places }) =>
        places !== 0 &&
        (played.has(title.id) || (kindOf(title.id) === 'tv' && families.has(familyOf(title.id)))),
    )
    .sort((a, b) => b.places - a.places)
}
