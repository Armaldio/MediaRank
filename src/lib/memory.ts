import { familyOf, kindOf } from './kind'
import type { Movie } from './types'

const verbs = { game: 'Played', boardgame: 'Played', book: 'Read' } as Record<string, string>

/** "Watched in 2021 · 10 episodes": the first thing that helps to place a title. */
export function reminder(title: Movie) {
  const verb = verbs[kindOf(title.id)] ?? 'Watched'
  const year = title.watchedAt && new Date(title.watchedAt).getFullYear()
  const episodes = title.episodes && `${title.episodes} episode${title.episodes > 1 ? 's' : ''}`
  return [year && `${verb} in ${year}`, episodes].filter(Boolean).join(' · ')
}

/** Days within which two titles were finished "around the same time". */
const WINDOW = 15
/** More titles than this on one day were ticked off at once: the date says nothing. */
const BULK = 10
const DAY = 86_400_000

const day = (title: Movie) => title.watchedAt!.slice(0, 10)

/** Titles finished around the same time, closest first. */
export function around(title: Movie, all: Movie[], count = 4) {
  if (!title.watchedAt) return []
  const families = new Map<string, Set<string>>()
  for (const other of all) {
    if (!other.watchedAt) continue
    const set = families.get(day(other)) ?? new Set()
    families.set(day(other), set.add(familyOf(other.id)))
  }
  const bulk = (t: Movie) => families.get(day(t))!.size > BULK
  if (bulk(title)) return []

  const at = Date.parse(title.watchedAt)
  const gap = (t: Movie) => Math.abs(Date.parse(t.watchedAt!) - at)
  const seen = new Set([familyOf(title.id)])
  return all
    .filter((t) => t.watchedAt && gap(t) <= WINDOW * DAY && !bulk(t))
    .sort((a, b) => gap(a) - gap(b))
    // One per series, and none of this one.
    .filter((t) => !seen.has(familyOf(t.id)) && seen.add(familyOf(t.id)))
    .slice(0, count)
}

/** A YouTube search, opened by the user: Floppy has no videos. */
export function trailerUrl(title: Movie) {
  if (!['movie', 'tv', 'season', 'game'].includes(kindOf(title.id))) return null
  const query = [title.title.replace(' · ', ' '), title.year, 'bande annonce'].filter(Boolean)
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.join(' '))}`
}
