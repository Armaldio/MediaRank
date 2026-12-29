import { rate, rating } from 'openskill'
import { describe, expect, it } from 'vitest'
import { nextMatch, priority, setKey } from './pairing'
import { createRater, formatValue, rateLibrary, unratedPrior } from './rating'
import type { Match, Movie } from './types'

const movie = (name: string, score: number | null, kind = 'movie'): Movie => ({
  id: `${kind}/x/${name}`,
  score,
  title: name,
  year: null,
  poster: null,
  watchedAt: null,
})
const match = (names: string[], n = 1): Match => ({
  id: String(n),
  ranking: names.map((name) => `movie/x/${name}`),
  createdAt: new Date(n * 1000).toISOString(),
})
const order = (movies: Movie[], matches: Match[] = []) =>
  rateLibrary(movies, matches).map((m) => m.title)

describe('rateLibrary', () => {
  it('seeds films from their Floppy rating', () => {
    const [top, bottom] = rateLibrary([movie('low', 3), movie('high', 9)], [])
    expect([top.title, top.value, bottom.value]).toEqual(['high', 9, 3])
  })

  it('starts unrated films at the median rating, with more uncertainty', () => {
    const movies = [movie('a', 6), movie('b', 8), movie('c', 9), movie('new', null)]
    const unrated = rateLibrary(movies, []).find((m) => m.title === 'new')!
    expect(unrated.value).toBe(8)
    expect(unrated.sigma).toBeGreaterThan(rateLibrary(movies, [])[0].sigma)
  })

  it('shows no value for an unrated film until it has played', () => {
    const movies = [movie('seen', 8), movie('new', null), movie('other', null)]
    const shown = (matches: Match[]) =>
      Object.fromEntries(rateLibrary(movies, matches).map((m) => [m.title, formatValue(m)]))
    expect(shown([])).toEqual({ seen: '8.0', new: '—', other: '—' })
    expect(shown([match(['new', 'seen'])]).new).not.toBe('—')
  })

  it('falls back to the OpenSkill default when nothing is rated', () => {
    expect(unratedPrior([movie('a', null)])).toEqual({ mu: 25, sigma: 25 / 3 })
  })

  it('brings both films of a tie closer together', () => {
    const movies = [movie('low', 3), movie('high', 9)]
    const [high, low] = rateLibrary(movies, [{ ...match(['low', 'high']), tie: true }])
    expect(high.title).toBe('high')
    expect(high.value).toBeLessThan(9)
    expect(low.value).toBeGreaterThan(3)
    expect([high.matches, low.matches]).toEqual([1, 1])
  })

  it('orders all three films of a top 3', () => {
    const movies = [movie('a', null), movie('b', null), movie('c', null)]
    expect(order(movies, [match(['c', 'a', 'b'])])).toEqual(['c', 'a', 'b'])
  })

  it('rates a top 3 as one three-player match, not as separate duels', () => {
    const movies = ['a', 'b', 'c'].map((id) => movie(id, null))
    const ranked = rateLibrary(movies, [match(['a', 'b', 'c'])])
    const expected = rate([[rating()], [rating()], [rating()]])
    expect(ranked.map((m) => [m.matches, m.sigma])).toEqual(expected.map(([r]) => [1, r.sigma]))
  })

  it('gives the values at the maximum of the documented log P', () => {
    const beta = 25 / 6
    const ids = ['a', 'b', 'c', 'd', 'e']
    const movies = ids.map((id) => movie(id, 5))
    const history = [
      match(['a', 'b', 'c', 'd', 'e'], 1), // best a, worst e
      match(['c', 'b', 'd'], 2),
      match(['e', 'a'], 3),
    ]
    const ranked = rateLibrary(movies, history)
    const fitted = ids.map((id) => ranked.find((t) => t.title === id)!)
    /** log p(w, S), and with `sign` −1 the choice of the lowest. */
    const logP = (mu: number[], w: number, among: number[], sign = 1) =>
      (sign * mu[w]) / beta - Math.log(among.reduce((s, j) => s + Math.exp((sign * mu[j]) / beta), 0))
    const posterior = (mu: number[]) =>
      mu.reduce((s, value) => s - (value - 25) ** 2 / (2 * (25 / 6) ** 2), 0) +
      logP(mu, 0, [0, 1, 2, 3, 4]) +
      logP(mu, 4, [1, 2, 3, 4], -1) +
      logP(mu, 2, [2, 1, 3]) +
      logP(mu, 1, [1, 3]) +
      logP(mu, 4, [4, 0])
    const mu = fitted.map((t) => t.mu)
    const h = 1e-3
    mu.forEach((_, i) => {
      const at = (step: number) => posterior(mu.map((v, j) => (i === j ? v + step : v)))
      expect((at(h) - at(-h)) / (2 * h)).toBeCloseTo(0, 3)
    })
  })

  it('takes from a best and worst of five only who is above the three others and below', () => {
    const movies = ['a', 'b', 'c', 'd', 'e'].map((id) => movie(id, 5))
    const ranked = rateLibrary(movies, [match(['d', 'a', 'b', 'c', 'e'])])
    expect(ranked[0].title).toBe('d')
    expect(ranked[4].title).toBe('e')
    expect(ranked[1].mu).toBeCloseTo(ranked[3].mu, 2)
    expect(ranked.map((t) => t.matches)).toEqual([1, 1, 1, 1, 1])
  })

  it('ignores a best and worst of five once one of its titles has left', () => {
    const movies = ['a', 'b', 'c', 'd'].map((id) => movie(id, 5))
    const ranked = rateLibrary(movies, [match(['e', 'a', 'b', 'c', 'd'])])
    expect(ranked.map((t) => [t.matches, t.mu])).toEqual(movies.map(() => [0, 25]))
  })

  it('carries a later match over to those who did not play it', () => {
    const movies = [movie('a', null), movie('b', null), movie('c', null)]
    const mu = (matches: Match[]) => rateLibrary(movies, matches).find((m) => m.title === 'a')!.mu
    expect(mu([match(['a', 'b'], 1), match(['b', 'c'], 2)])).toBeGreaterThan(mu([match(['a', 'b'])]))
  })

  it('does not depend on the order of the answers', () => {
    const movies = [movie('a', 8), movie('b', 7), movie('c', null)]
    const values = (matches: Match[]) =>
      rateLibrary(movies, matches).map((m) => [m.title, m.value.toFixed(2)])
    expect(values([match(['c', 'a'], 1), match(['a', 'b'], 2)])).toEqual(
      values([match(['a', 'b'], 1), match(['c', 'a'], 2)]),
    )
  })

  it('lets matches override the initial rating', () => {
    const movies = [movie('a', 7), movie('b', 6)]
    const upsets = [1, 2, 3].map((n) => match(['b', 'a'], n))
    expect(order(movies, upsets)).toEqual(['b', 'a'])
  })

  it('places unrated films in the middle of the ranking, not after it', () => {
    const movies = [movie('a', 9), movie('z', 7), movie('low', 3), movie('m', null)]
    expect(order(movies)).toEqual(['a', 'm', 'z', 'low'])
  })

  it('takes the median of each kind separately', () => {
    const library = [movie('a', 9), movie('b', 3, 'game'), movie('new', null, 'game')]
    expect(rateLibrary(library, []).find((m) => m.title === 'new')!.value).toBe(3)
  })

  it('re-applies history when the library changes', () => {
    const history = [match(['a', 'gone', 'b'])]
    const before = rateLibrary([movie('a', 5), movie('b', 5)], history)
    const after = rateLibrary([movie('a', 5), movie('b', 5), movie('fresh', 10)], history)
    expect(after[0].title).toBe('fresh')
    expect(after.find((m) => m.title === 'a')!.mu).toBe(before[0].mu)
  })
})

describe('nextMatch', () => {
  const library = rateLibrary(
    ['a', 'b', 'c', 'd'].map((id) => movie(id, 5)),
    [],
  )

  it('returns distinct films of the requested size', () => {
    for (const size of [2, 3] as const) {
      const set = nextMatch(library, [], size)!
      expect(new Set(set.map((m) => m.id)).size).toBe(size)
    }
  })

  it('avoids sets already played or skipped', () => {
    const three = library.slice(0, 3)
    const played = [{ id: '1', ranking: [three[0].id, three[1].id], createdAt: '' }]
    const skipped = new Set([setKey([three[0].id, three[2].id])])
    for (let i = 0; i < 30; i++) {
      const set = nextMatch(three, played, 2, skipped)!
      expect(setKey(set.map((m) => m.id))).toBe(setKey([three[1].id, three[2].id]))
    }
  })

  it('starts with what was finished recently, then what can reach the top', () => {
    const now = Date.parse('2026-12-23')
    const seen = (name: string, score: number, watchedAt: string | null) => ({
      ...movie(name, score),
      watchedAt,
    })
    // Twelve old titles rated low, and twelve low ones finished last week.
    const many = (prefix: string, score: number, date: string | null) =>
      Array.from({ length: 12 }, (_, i) => seen(`${prefix}${i}`, score, date))
    const titles = rateLibrary(
      [...many('old', 6, '2020-01-01'), ...many('new', 6, '2026-12-16')],
      [],
    )
    const best = rateLibrary([...many('top', 9, null), ...many('flop', 2, null)], [])
    for (let i = 0; i < 20; i++) {
      const recent = nextMatch(titles, [], 2, new Set(), Math.random, now)!
      expect(recent.every((m) => m.title.startsWith('new'))).toBe(true)
      const high = nextMatch(best, [], 2, new Set(), Math.random, now)!
      expect(high.every((m) => m.title.startsWith('top'))).toBe(true)
    }
  })

  /** `n` titles rated `score`, each having played `settled` matches. */
  const group = (prefix: string, n: number, score: number, settled: number) =>
    rateLibrary(
      Array.from({ length: n }, (_, i) => movie(`${prefix}${i}`, score)),
      [],
    ).map((t) => ({ ...t, matches: settled, settled }))
  const names = (set: { title: string }[]) => set.map((t) => t.title)

  it('puts a title never compared before better ranked, settled ones', () => {
    const titles = [...group('top', 20, 9, 5), ...group('low', 1, 2, 0)]
    for (let i = 0; i < 30; i++) {
      expect(names(nextMatch(titles, [], 2)!)).toContain('low0')
    }
  })

  it('then puts the little compared before the settled', () => {
    const titles = [...group('top', 20, 9, 5), ...group('few', 1, 3, 2)]
    for (let i = 0; i < 30; i++) {
      expect(names(nextMatch(titles, [], 2)!)).toContain('few0')
    }
  })

  it('opposes a new title to the least compared of similar strength', () => {
    const titles = [...group('done', 20, 7, 5), ...group('new', 3, 7, 0)]
    for (let i = 0; i < 30; i++) {
      for (const size of [2, 3] as const) {
        expect(names(nextMatch(titles, [], size)!).every((t) => t.startsWith('new'))).toBe(true)
      }
    }
  })

  it('does not go far in strength just to find a new opponent', () => {
    const titles = [...group('near', 10, 9, 5), ...group('mine', 1, 9, 0), ...group('far', 1, 2, 1)]
    for (let i = 0; i < 30; i++) {
      const set = names(nextMatch(titles, [], 2)!)
      if (set.includes('mine0')) expect(set).not.toContain('far0')
    }
  })

  it('stops insisting on a title skipped twice', () => {
    const titles = [...group('top', 10, 9, 5), ...group('low', 1, 2, 0)]
    const low = titles.find((t) => t.title === 'low0')!
    const skipped = new Set(titles.slice(0, 2).map((t) => setKey([low.id, t.id])))
    const drawn = Array.from({ length: 30 }, () => names(nextMatch(titles, [], 2, skipped)!))
    expect(drawn.some((set) => !set.includes('low0'))).toBe(true)
  })

  it('compares the whole library before settled titles come back', () => {
    const movies = Array.from({ length: 60 }, (_, i) => movie(`m${i}`, 2 + (i % 8)))
    const rater = createRater()
    const matches: Match[] = []
    while (rater(movies, matches).some((t) => !t.matches)) {
      const set = nextMatch(rater(movies, matches), matches, 2)!
      expect(set.some((t) => !t.matches)).toBe(true)
      matches.push({ ...match([], matches.length + 1), ranking: set.map((t) => t.id) })
    }
    expect(matches.length).toBeLessThan(45)
  })

  /** Recently finished titles are the most wanted: they are the ones that came back. */
  const dated = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...movie(`d${i}`, 7),
      watchedAt: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
    }))

  it('keeps a title away for 10 matches, as opponent too', () => {
    const movies = dated(80)
    const rater = createRater()
    for (const size of [2, 3] as const) {
      const matches: Match[] = []
      for (let n = 1; n <= 60; n++) {
        const set = nextMatch(rater(movies, matches), matches, size)!.map((t) => t.id)
        const shown = matches.slice(-10).flatMap((m) => m.ranking)
        expect(set.filter((id) => shown.includes(id))).toEqual([])
        matches.push({ ...match([], n), ranking: set })
      }
    }
  })

  it('keeps skipped titles away as well', () => {
    const titles = rateLibrary(dated(80), [])
    const skipped = new Set<string>()
    for (let n = 0; n < 30; n++) {
      const set = nextMatch(titles, [], 2, skipped)!.map((t) => t.id)
      const shown = [...skipped].slice(-10).join('|').split('|')
      expect(set.filter((id) => shown.includes(id))).toEqual([])
      skipped.add(setKey(set))
    }
  })

  it('still draws from a selection too small for the full wait', () => {
    const titles = rateLibrary(dated(12), [])
    const matches: Match[] = []
    for (let n = 1; n <= 30; n++) {
      const set = nextMatch(titles, matches, 3)!.map((t) => t.id)
      const shown = matches.slice(-2).flatMap((m) => m.ranking)
      expect(set.filter((id) => shown.includes(id))).toEqual([])
      matches.push({ ...match([], n), ranking: set })
    }
  })

  it('wants a title less once it has played', () => {
    const [title] = library
    expect(priority({ ...title, settled: 3 }, 0)).toBeLessThan(priority(title, 0))
  })

  it('returns null when the library is too small', () => {
    expect(nextMatch(library.slice(0, 2), [], 3)).toBeNull()
  })
})

describe('a new season', () => {
  const series = (seasonsFinished?: string[]) => [
    { ...movie('show', 7, 'tv'), seasonsFinished },
    movie('other', 7, 'tv'),
  ]
  const duel = (n: number): Match => ({
    id: String(n),
    ranking: ['tv/x/other', 'tv/x/show'],
    createdAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
  })
  const show = (movies: Movie[], matches: Match[]) =>
    rateLibrary(movies, matches).find((t) => t.title === 'show')!

  it('makes a series that had played less sure, at the same value', () => {
    const before = show(series(), [duel(1)])
    const after = show(series(['2026-02-01']), [duel(1)])
    expect([after.value, after.matches, after.settled]).toEqual([before.value, 1, 0])
    expect(after.sigma).toBeGreaterThan(before.sigma)
  })

  it('lets the next match move it further', () => {
    const later = duel(60)
    const win = { ...later, ranking: ['tv/x/show', 'tv/x/other'] }
    const before = show(series(), [duel(1), win])
    const after = show(series(['2026-02-01']), [duel(1), win])
    expect(after.value).toBeGreaterThan(before.value)
    expect(after.settled).toBe(1)
  })

  it('keeps its place until it plays again', () => {
    const win = { ...duel(1), ranking: ['tv/x/show', 'tv/x/other'] }
    const movies = series(['2026-02-01'])
    const before = show(series(), [win, duel(2), duel(3)])
    expect(show(movies, [win, duel(2), duel(3)]).mu).toBe(before.mu)
  })

  it('changes nothing for seasons finished before its matches', () => {
    expect(show(series(['2025-06-01']), [duel(1)])).toMatchObject({
      sigma: show(series(), [duel(1)]).sigma,
      settled: 1,
    })
  })

  it('applies the same when matches are added one at a time', () => {
    const movies = series(['2026-02-01'])
    const rater = createRater()
    rater(movies, [duel(1)])
    expect(rater(movies, [duel(1), duel(60)])).toEqual(rateLibrary(movies, [duel(1), duel(60)]))
  })
})

describe('seasons and their series', () => {
  const season = (show: string, n: number) => ({
    ...movie('', 8, 'tv'),
    id: `season/x/${show}/${n}`,
    title: `${show} ${n}`,
  })
  const movies = [
    movie('a', 8, 'tv'),
    movie('b', 8, 'tv'),
    season('a', 1),
    season('a', 2),
    season('b', 1),
  ]
  const beats = (winner: string, loser: string, n = 1): Match => ({
    id: String(n),
    ranking: [`season/x/${winner}`, `season/x/${loser}`],
    createdAt: new Date(n * 1000).toISOString(),
  })
  const get = (matches: Match[], title: string) =>
    rateLibrary(movies, matches).find((t) => t.title === title)!

  it('moves a series with its seasons, by half', () => {
    const matches = [beats('a/1', 'b/1')]
    const won = get(matches, 'a 1').value - 8
    expect(get(matches, 'a').value - 8).toBeCloseTo(won / 2)
    expect(get(matches, 'a').seasonShift).toBeCloseTo(won / 2)
    expect(get(matches, 'b').value).toBeLessThan(8)
  })

  it('counts the latest watched season twice', () => {
    const matches = [beats('a/1', 'b/1'), beats('b/1', 'a/2', 2)]
    const first = get(matches, 'a 1').value - 8
    const last = get(matches, 'a 2').value - 8
    expect(get(matches, 'a').seasonShift).toBeCloseTo((first + 2 * last) / 3 / 2)
  })

  it('leaves a series alone while no season has played', () => {
    expect(get([], 'a')).toMatchObject({ value: 8, seasonShift: 0 })
  })
})
