import { describe, expect, it } from 'vitest'
import { activity, coverage, movers } from './progress'
import { createRater, rateLibrary } from './rating'
import type { Match, Movie } from './types'

const movie = (name: string, score: number | null = null): Movie => ({
  id: `movie/x/${name}`,
  score,
  title: name,
  year: null,
  poster: null,
  watchedAt: null,
})
const match = (names: string[], at: Date, id = at.toISOString()): Match => ({
  id,
  ranking: names.map((name) => `movie/x/${name}`),
  createdAt: at.toISOString(),
})
const day = (n: number) => new Date(2026, 11, n, 12)
const library = [movie('a', 8), movie('b', 7), movie('c', 6), movie('d')]

describe('createRater', () => {
  const history = [match(['c', 'a'], day(1)), match(['d', 'b', 'a'], day(2)), match(['b', 'c'], day(3))]

  it('gives the same result as a replay from scratch, match after match', () => {
    const rater = createRater()
    for (let n = 0; n <= history.length; n++) {
      expect(rater(library, history.slice(0, n))).toEqual(rateLibrary(library, history.slice(0, n)))
    }
  })

  it('starts over after an undo, an older match or a new library', () => {
    const rater = createRater()
    rater(library, history)
    expect(rater(library, history.slice(0, 2))).toEqual(rateLibrary(library, history.slice(0, 2)))
    const older = [...history, match(['a', 'd'], day(0))]
    expect(rater(library, older)).toEqual(rateLibrary(library, older))
    const rerated = [movie('a', 2), ...library.slice(1)]
    expect(rater(rerated, older)).toEqual(rateLibrary(rerated, older))
  })

  it('leaves earlier results untouched', () => {
    const rater = createRater()
    const first = rater(library, history.slice(0, 1))
    const copy = structuredClone(first)
    rater(library, history)
    expect(first).toEqual(copy)
  })
})

describe('progress', () => {
  it('counts what has been compared and what is settled', () => {
    const matches = [1, 2, 3, 4, 5].map((n) => match(['a', 'b'], day(n)))
    matches.push(match(['a', 'c'], day(6)))
    expect(coverage(rateLibrary(library, matches))).toEqual({ total: 4, compared: 3, stable: 2 })
  })

  it('buckets matches by day and by week', () => {
    const matches = [day(21), day(23), day(23), day(14), day(1)].map((d, i) =>
      match(['a', 'b'], d, String(i)),
    )
    expect(activity(matches, 'day', 3, day(23)).map((b) => b.count)).toEqual([1, 0, 2])
    // Weeks start on Monday: 14 and 21 December 2026 are Mondays.
    expect(activity(matches, 'week', 2, day(23)).map((b) => b.count)).toEqual([1, 3])
  })

  it('reports who moved since a date', () => {
    const matches = [match(['c', 'a'], day(20)), match(['c', 'b'], day(21)), match(['d', 'a'], day(22))]
    const moves = movers(library, matches, rateLibrary(library, matches), 'movie', day(10))
    // The unrated title has a starting position too, and won its match.
    expect(moves.map((m) => m.title.title).slice(0, 2).sort()).toEqual(['c', 'd'])
    expect(moves[0].places).toBeGreaterThan(0)
    expect(moves.at(-1)!.places).toBeLessThan(0)
  })
})
