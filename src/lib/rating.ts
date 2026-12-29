import { rate, rating } from 'openskill'
import { BEST_WORST, fit, type Game, type Prior } from './fit'
import { familyOf, kindOf, KINDS, seasonNumber } from './kind'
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
/** Share of what its seasons won or lost that a series takes on. */
const SEASON_SHARE = 0.5
/** The latest watched season counts this many times. */
const LAST_SEASON_WEIGHT = 2

export interface Rating {
  mu: number
  sigma: number
}

export interface RankedMovie extends Movie, Rating {
  matches: number
  /** Matches since the title last changed: all of them, unless a season came out. */
  settled: number
  /** Series only: points of value given or taken by the duels of its seasons. */
  seasonShift: number
  /** Where it started, before any match. */
  priorMu: number
  /** Date of its last match. */
  playedAt?: number
  /** mu expressed on Floppy's 0–10 scale. */
  value: number
}

/**
 * Neither rated in Floppy nor played: its value is only the prior it is ranked
 * with, which would read as an opinion nobody gave.
 */
export const isValued = (title: RankedMovie) =>
  title.score !== null || title.matches > 0 || title.seasonShift !== 0

export const formatValue = (title: RankedMovie) => (isValued(title) ? title.value.toFixed(1) : '—')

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
      const start = { matches: 0, settled: 0, seasonShift: 0, priorMu: prior.mu }
      return [movie.id, { ...movie, ...prior, ...start, value }]
    }),
  )
}

/** Whether a season was finished between the last match of a series and `until`. */
function isReopened({ playedAt, seasonsFinished }: RankedMovie, until: number) {
  if (playedAt === undefined || !seasonsFinished) return false
  return seasonsFinished.some((date) => {
    const at = Date.parse(date)
    return at > playedAt && at <= until
  })
}

/**
 * A season finished since the last match of a series may change the opinion of
 * it: the series keeps its place, which is just less sure.
 */
function reopen(title: RankedMovie, until: number): RankedMovie {
  return isReopened(title, until)
    ? { ...title, sigma: Math.max(title.sigma, REOPENED_SIGMA), settled: 0 }
    : title
}

/**
 * The mu of every title, fitted on the whole history (see `fit`). The replay
 * still gives the rest: `sigma` and the counts, which drive the pairing.
 *
 * A reopened series starts over from the place it had then: its earlier matches
 * keep informing its opponents, but no longer hold it there.
 */
function fitted(movies: Movie[], history: Match[]) {
  const table = priors(movies)
  const anchors = new Map<string, Prior>(table)
  const games: Game[] = []
  let then: Map<string, number> | undefined
  for (const match of history) {
    const at = Date.parse(match.createdAt)
    const ids = match.ranking.filter((id) => table.has(id))
    // Without all five, the first and last left are not the best and worst chosen.
    if (ids.length < 2 || (match.ranking.length === BEST_WORST && ids.length < BEST_WORST)) continue
    const reopened = ids.filter((id) => isReopened(table.get(id)!, at))
    if (reopened.length) {
      then = fit(anchors, games, then)
      for (const id of reopened) {
        anchors.set(id, { mu: then.get(id)!, sigma: REOPENED_SIGMA, from: games.length })
      }
    }
    for (const id of ids) table.set(id, { ...table.get(id)!, playedAt: at })
    games.push({ ids, tie: match.tie ?? false })
  }
  return fit(anchors, games, then)
}

/**
 * How much mu each series takes from the duels of its seasons: a share of their
 * average movement, the latest watched season counting double once it has played.
 */
function seasonShifts(titles: RankedMovie[]) {
  const seasons = titles.filter((t) => kindOf(t.id) === 'season')
  const last = new Map<string, number>()
  for (const { id } of seasons) {
    last.set(familyOf(id), Math.max(last.get(familyOf(id)) ?? 0, seasonNumber(id)))
  }
  const sums = new Map<string, { moved: number; weight: number }>()
  for (const season of seasons) {
    if (!season.matches) continue
    const family = familyOf(season.id)
    const weight = seasonNumber(season.id) === last.get(family) ? LAST_SEASON_WEIGHT : 1
    const sum = sums.get(family) ?? { moved: 0, weight: 0 }
    sum.moved += (season.mu - season.priorMu) * weight
    sum.weight += weight
    sums.set(family, sum)
  }
  return new Map(
    [...sums].map(([family, { moved, weight }]) => [family, (SEASON_SHARE * moved) / weight]),
  )
}

/** Added on the way out: duels between series are still played on their own mu. */
function withSeasons(title: RankedMovie, shifts: Map<string, number>): RankedMovie {
  const shift = kindOf(title.id) === 'tv' && shifts.get(familyOf(title.id))
  if (!shift) return title
  const mu = title.mu + shift
  return { ...title, mu, value: valueFromMu(mu), seasonShift: shift / MU_PER_POINT }
}

/** Entries are replaced, not edited: earlier results stay as they were. */
function play(table: Map<string, RankedMovie>, match: Match) {
  // Films that left the library are dropped; the others keep their order.
  const at = Date.parse(match.createdAt)
  const players = match.ranking.flatMap((id) => {
    const title = table.get(id)
    return title ? [reopen(title, at)] : []
  })
  const five = match.ranking.length === BEST_WORST
  if (players.length < (five ? BEST_WORST : 2)) return
  // Best and worst: the three in between are level.
  const rank = match.tie ? players.map(() => 1) : five ? [1, 2, 2, 2, 3] : undefined
  const results = rate(
    players.map((p) => [rating({ mu: p.mu, sigma: p.sigma })]),
    rank && { rank },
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
    })
  })
}

/**
 * Ratings are never stored: they are the Floppy priors with the match history
 * on top. A new film or an edited rating is therefore picked up by the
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

    const mu = fitted(movies, history)
    const titles = [...table.values()].map((title) => ({
      ...title,
      mu: mu.get(title.id)!,
      value: valueFromMu(mu.get(title.id)!),
    }))
    const shifts = seasonShifts(titles)
    const ranked = titles
      // Seasons finished after the last match of their series.
      .map((title) => withSeasons(reopen(title, Infinity), shifts))
      // Ties go by name, so that unrated titles mix with the median ones.
      .sort((a, b) => b.mu - a.mu || a.title.localeCompare(b.title))
    last = { movies, ids: history.map((m) => m.id), table, ranked }
    return ranked
  }
}

/** The whole history, from scratch. */
export const rateLibrary = (movies: Movie[], matches: Match[]) => createRater()(movies, matches)
