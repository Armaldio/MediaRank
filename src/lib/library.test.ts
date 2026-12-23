import { describe, expect, it } from 'vitest'
import { toMovies, type FloppyEntry } from '../../supabase/functions/_shared/library'

const entry = (over: Partial<FloppyEntry> & { image?: string } = {}): FloppyEntry => ({
  item_id: 'movie/tmdb/1',
  score: null,
  status: 3,
  item: { title: 'Original', image: over.image, release_datetime: '1999-03-31T00:00:00Z' },
  ...over,
})

describe('toMovies', () => {
  it('keeps watched or rated films only', () => {
    const movies = toMovies(
      [entry(), entry({ status: 0 }), entry({ status: 4, score: 2 })],
      'http://floppy:8000',
    )
    expect(movies.map((m) => m.score)).toEqual([null, 2])
    expect(movies[0].year).toBe(1999)
  })

  it('exposes archived posters through the public address', () => {
    const [movie] = toMovies(
      [entry({ image: 'http://floppy:8000/media/p.jpg' })],
      'http://floppy:8000',
      'https://floppy.example.com',
    )
    expect(movie.poster).toBe('https://floppy.example.com/media/p.jpg')
  })

  it('drops the inline placeholder', () => {
    expect(toMovies([entry({ image: 'data:image/svg+xml;base64,AA' })], 'http://f')[0].poster).toBe(
      null,
    )
  })
})
