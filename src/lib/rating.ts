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
/** Uncertainty of a series again once a new season has been finished. */
const REOPENED_SIGMA = SIGMA * 0.75

export interface Rating {
  mu: number
  sigma: number
}

export interface RankedMovie extends Movie, Rating {
  matches: number
  /** Matches since the title last changed: all of them, unless a season came out. */
  settled: number
  /** Date of its last match. */
  playedAt?: number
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

const byDate = (a: Match, b: Match) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)

/** Sorting an already sorted history would cost more than checking it. */
const chronological = (matches: Match[]) =>
  matches.every((m, i) => i === 0 || byDate(matches[i - 1], m) <= 0)
    ? matches
    : [...matches].sort(byDate)

function priors(movies: Movie[]) {
  // Each kind has its own median: games are not rated like films.
  const unrated = Object.fromEntries(
    KINDS.map((kind) => [kind, unratedPrior(movies.filter((m) => kindOf(m.id) === kind))]),
  )
  return new Map<string, RankedMovie>(
    movies.map((movie) => {
      const prior =
        movie.score === null
          ? unrated[kindOf(movie.id)]
          : { mu: muFromScore(movie.score), sigma: RATED_SIGMA }
      const value = valueFromMu(prior.mu)
      return [movie.id, { ...movie, ...prior, matches: 0, settled: 0, value }]
    }),
  )
}

/**
 * A season finished since the last match of a series may change the opinion of
 * it: the series keeps its place, which is just less sure.
 */
function reopen(title: RankedMovie, until: number): RankedMovie {
  const { playedAt } = title
  if (playedAt === undefined || !title.seasonsFinished) return title
  const changed = title.seasonsFinished.some((date) => {
    const at = Date.parse(date)
    return at > playedAt && at <= until
  })
  return changed ? { ...title, sigma: Math.max(title.sigma, REOPENED_SIGMA), settled: 0 } : title
}

/** Entries are replaced, not edited: earlier results stay as they were. */
function play(table: Map<string, RankedMovie>, match: Match) {
  // Films that left the library are dropped; the others keep their order.
  const at = Date.parse(match.createdAt)
  const players = match.ranking.flatMap((id) => {
    const title = table.get(id)
    return title ? [reopen(title, at)] : []
  })
  if (players.length < 2) return
  const results = rate(
    players.map((p) => [rating({ mu: p.mu, sigma: p.sigma })]),
    match.tie ? { rank: players.map(() => 1) } : undefined,
  )
  players.forEach((player, i) => {
    const [{ mu, sigma }] = results[i]
    table.set(player.id, {
      ...player,
      mu,
      sigma,
      matches: player.matches + 1,
      settled: player.settled + 1,
      playedAt: at,
      value: valueFromMu(mu),
    })
  })
}

/**
 * Ratings are never stored: they are the Floppy priors with the match history
 * replayed on top. A new film or an edited rating is therefore picked up by the
 * next library sync without any migration.
 *
 * The returned function remembers its last result: when the history has only
 * grown at its end, just the new matches are played.
 */
export function createRater() {
  let last:
    | { movies: Movie[]; ids: string[]; table: Map<string, RankedMovie>; ranked: RankedMovie[] }
    | undefined

  return (movies: Movie[], matches: Match[]): RankedMovie[] => {
    const history = chronological(matches)
    const appended =
      last?.movies === movies && last.ids.every((id, i) => history[i]?.id === id)
    const played = appended ? last!.ids.length : 0
    if (appended && played === history.length) return last!.ranked

    const table = appended ? last!.table : priors(movies)
    for (let i = played; i < history.length; i++) play(table, history[i])

    // Seasons finished after the last match of their series.
    const ranked = [...table.values()]
      .map((title) => reopen(title, Infinity))
      // Ties go by name, so that unrated titles mix with the median ones.
      .sort((a, b) => b.mu - a.mu || a.title.localeCompare(b.title))
    last = { movies, ids: history.map((m) => m.id), table, ranked }
    return ranked
  }
}

/** The whole history, from scratch. */
export const rateLibrary = (movies: Movie[], matches: Match[]) => createRater()(movies, matches)
