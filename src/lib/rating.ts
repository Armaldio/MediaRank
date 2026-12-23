import { rate, rating } from 'openskill'
import { kindOf, KINDS } from './kind'
import type { Match, Movie } from './types'

/** OpenSkill defaults. */
const MU = 25
const SIGMA = 25 / 3
/** A Floppy rating is real information, so a rated film starts half as uncertain. */
const RATED_SIGMA = SIGMA / 2
/** One Floppy point is worth this much mu: 0/10 → 12.5, 5/10 → 25, 10/10 → 37.5. */
const MU_PER_POINT = 2.5

export interface Rating {
  mu: number
  sigma: number
}

export interface RankedMovie extends Movie, Rating {
  matches: number
  /** mu expressed on Floppy's 0–10 scale. */
  value: number
}

const muFromScore = (score: number) => MU + (score - 5) * MU_PER_POINT
const valueFromMu = (mu: number) => Math.min(10, Math.max(0, 5 + (mu - MU) / MU_PER_POINT))

/**
 * Unrated films start at the median of the user's own ratings (not an arbitrary
 * 5/10) with full uncertainty, so their first matches move them a lot.
 */
export function unratedPrior(movies: Movie[]): Rating {
  const scores = movies.flatMap((m) => (m.score === null ? [] : [m.score])).sort((a, b) => a - b)
  if (!scores.length) return { mu: MU, sigma: SIGMA }
  const middle = scores.length >> 1
  const median = scores.length % 2 ? scores[middle] : (scores[middle - 1] + scores[middle]) / 2
  return { mu: muFromScore(median), sigma: SIGMA }
}

/**
 * Ratings are never stored: they are the Floppy priors with the match history
 * replayed on top. A new film or an edited rating is therefore picked up by the
 * next library sync without any migration.
 */
export function rateLibrary(movies: Movie[], matches: Match[]): RankedMovie[] {
  // Each kind has its own median: games are not rated like films.
  const unrated = Object.fromEntries(
    KINDS.map((kind) => [kind, unratedPrior(movies.filter((m) => kindOf(m.id) === kind))]),
  )
  const table = new Map<string, RankedMovie>()
  for (const movie of movies) {
    const prior =
      movie.score === null ? unrated[kindOf(movie.id)] : { mu: muFromScore(movie.score), sigma: RATED_SIGMA }
    table.set(movie.id, { ...movie, ...prior, matches: 0, value: 0 })
  }

  const chronological = [...matches].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  )
  for (const match of chronological) {
    // Films that left the library are dropped; the others keep their order.
    const players = match.ranking.flatMap((id) => table.get(id) ?? [])
    if (players.length < 2) continue
    const results = rate(players.map((p) => [rating({ mu: p.mu, sigma: p.sigma })]))
    players.forEach((player, i) => {
      player.mu = results[i][0].mu
      player.sigma = results[i][0].sigma
      player.matches++
    })
  }

  const ranked = [...table.values()]
  for (const movie of ranked) movie.value = valueFromMu(movie.mu)
  return ranked.sort((a, b) => b.mu - a.mu || a.sigma - b.sigma || a.title.localeCompare(b.title))
}

/** A film with neither a Floppy rating nor a match has no position yet. */
export const isUnranked = (movie: RankedMovie) => movie.score === null && movie.matches === 0
