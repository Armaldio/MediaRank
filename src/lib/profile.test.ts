import { describe, expect, it } from 'vitest'
import { decade, groups, surprises } from './profile'
import type { RankedMovie } from './rating'

const title = (name: string, value: number, more: Partial<RankedMovie> = {}): RankedMovie => ({
  id: `movie/x/${name}`,
  title: name,
  year: 1999,
  poster: null,
  score: 7,
  watchedAt: null,
  mu: 25,
  sigma: 4,
  matches: 1,
  settled: 1,
  seasonShift: 0,
  priorMu: 25,
  value,
  ...more,
})

describe('profile', () => {
  it('ranks groups of three or more, favouring larger ones', () => {
    const tagged = (tag: string, value: number, n: number) =>
      Array.from({ length: n }, (_, i) => title(`${tag}${i}`, value))
    const titles = [...tagged('a', 9, 3), ...tagged('b', 8.8, 20), ...tagged('c', 10, 2), ...tagged('d', 5, 30)]
    const result = groups(titles, (t) => [t.title[0]])
    expect(result.map((g) => g.name)).toEqual(['b', 'a', 'd'])
    expect(result[1]).toMatchObject({ name: 'a', count: 3, value: 9 })
    expect(result[1].score).toBeLessThan(result[0].score)
  })

  it('names decades', () => {
    expect(decade(title('a', 1))).toEqual(['1990s'])
    expect(decade(title('a', 1, { year: null }))).toEqual([])
  })

  it('lists rated, played titles that moved away from their rating', () => {
    const titles = [
      title('up', 8),
      title('down', 5.5),
      title('same', 7.1),
      title('new', 9, { matches: 0 }),
      title('unrated', 9, { score: null }),
    ]
    expect(surprises(titles).map((s) => s.title.title)).toEqual(['up', 'down'])
  })
})
