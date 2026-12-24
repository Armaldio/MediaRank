import type { Details } from '../../supabase/functions/_shared/library'
import { kindOf, type Kind } from './kind'
import type { Movie } from './types'

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

const facts: Record<Kind, (d: Details) => (string | number | false | null | undefined)[]> = {
  movie: (d) => [d.runtime, d.directors[0]],
  tv: (d) => [d.seasons && plural(d.seasons, 'season'), d.studios[0]],
  season: (d) => [d.episodes && plural(d.episodes, 'episode')],
  game: (d) => [d.hoursToBeat && `${d.hoursToBeat} h`, d.companies[0]],
  boardgame: (d) => [d.players && `${d.players} player${d.players === '1' ? '' : 's'}`, d.playtime && `${d.playtime} min`],
  book: (d) => [d.chapters && plural(d.chapters, 'chapter')],
}

/** The one-line summary of a card: year, length and who made it. */
export function summary(title: Movie, details?: Details) {
  const year = details?.releaseDate?.slice(0, 4) ?? title.year
  const rest = details ? facts[kindOf(title.id)](details) : []
  return [year, ...rest].filter(Boolean).join(' · ')
}

/** Cast for films and series, platforms for games, designers for board games. */
export function people(title: Movie, details: Details) {
  const kind = kindOf(title.id)
  if (kind === 'game') return details.platforms.slice(0, 4).join(', ')
  if (kind === 'boardgame') return details.designers.slice(0, 3).join(', ')
  return details.cast
    .slice(0, 3)
    .map((p) => p.name)
    .join(', ')
}

/**
 * The single picture of a duel card. Nothing while the page is on its way, so
 * that the poster is not shown only to be replaced by the backdrop.
 */
export function artwork(title: Movie, details?: Details, unavailable = false) {
  if (details) return details.backdrop ?? title.poster
  return unavailable ? title.poster : null
}
