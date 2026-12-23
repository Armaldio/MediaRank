import type { Details } from '../../supabase/functions/_shared/library'
import { kindOf } from './kind'
import type { Movie } from './types'

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** The one-line summary of a card: year, length and who made it. */
export function summary(title: Movie, details?: Details) {
  const year = details?.releaseDate?.slice(0, 4) ?? title.year
  const kind = kindOf(title.id)
  const rest =
    !details
      ? []
      : kind === 'tv'
        ? [details.seasons && plural(details.seasons, 'season'), details.studios[0]]
        : kind === 'game'
          ? [details.hoursToBeat && `${details.hoursToBeat} h`, details.companies[0]]
          : [details.runtime, details.directors[0]]
  return [year, ...rest].filter(Boolean).join(' · ')
}

/** Cast for films and series; platforms for games, which have none. */
export function people(title: Movie, details: Details) {
  return kindOf(title.id) === 'game'
    ? details.platforms.slice(0, 4).join(', ')
    : details.cast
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
