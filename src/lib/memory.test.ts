import { describe, expect, it } from 'vitest'
import { around, reminder, trailerUrl } from './memory'
import type { Movie } from './types'

const title = (id: string, watchedAt: string | null, more: Partial<Movie> = {}): Movie => ({
  id,
  title: id,
  year: 2021,
  poster: null,
  score: null,
  watchedAt,
  ...more,
})

describe('memory', () => {
  it('says when a title was watched, and how much of it', () => {
    expect(reminder(title('tv/x/1', '2021-08-11', { episodes: 10 }))).toBe(
      'Watched in 2021 · 10 episodes',
    )
    expect(reminder(title('book/x/1', '2020-01-02'))).toBe('Read in 2020')
    expect(reminder(title('game/x/1', null))).toBe('')
  })

  it('finds the closest titles, without the show itself', () => {
    const panic = title('tv/x/1', '2021-08-11')
    const all = [
      panic,
      title('season/x/1/1', '2021-08-11'),
      title('movie/x/near', '2021-08-12'),
      title('season/x/2/1', '2021-08-20'),
      title('tv/x/2', '2021-08-21'),
      title('movie/x/far', '2021-09-30'),
    ]
    expect(around(panic, all).map((t) => t.id)).toEqual(['movie/x/near', 'season/x/2/1'])
  })

  it('stays silent about days when many titles were ticked off at once', () => {
    const bulk = Array.from({ length: 11 }, (_, i) => title(`movie/x/${i}`, '2021-08-11'))
    const other = title('movie/x/other', '2021-08-12')
    expect(around(bulk[0], [...bulk, other])).toEqual([])
    expect(around(other, [...bulk, other])).toEqual([])
  })

  it('searches a trailer for what can have one', () => {
    expect(trailerUrl(title('season/x/1/2', null, { title: 'Panic · Season 2' }))).toContain(
      'search_query=Panic%20Season%202%202021%20bande%20annonce',
    )
    expect(trailerUrl(title('boardgame/x/1', null))).toBeNull()
  })
})
