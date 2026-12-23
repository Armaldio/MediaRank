import { describe, expect, it } from 'vitest'
import { fetchEntries } from '../../supabase/functions/_shared/fetch'
import { toDetails, toMovies, type FloppyEntry } from '../../supabase/functions/_shared/library'

const entry = (over: Partial<FloppyEntry> & { image?: string } = {}): FloppyEntry => ({
  item_id: 'movie/tmdb/1',
  score: null,
  status: 3,
  item: { title: 'Original', image: over.image, release_datetime: '1999-03-31T00:00:00Z' },
  ...over,
})

describe('toMovies', () => {
  it('keeps what was started or rated', () => {
    const movies = toMovies(
      [entry(), entry({ item_id: 'b', status: 0 }), entry({ item_id: 'c', status: 4, score: 2 })],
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

describe('toDetails', () => {
  it('keeps what helps to remember a film', () => {
    const details = toDetails(
      {
        synopsis: 'A hacker.',
        genres: ['Action'],
        details: { runtime: '2h 16m' },
        crew: [
          { name: 'Lana', role: 'Director', department: 'Directing' },
          { name: 'Lana', role: 'Writer', department: 'Writing' },
        ],
        consumptions: [{ end_date: '2020-05-01T00:00:00Z', notes: 'Great' }, { notes: '' }],
      },
      'http://f',
    )
    expect(details.directors).toEqual(['Lana'])
    expect(details.writers).toEqual(['Lana'])
    expect(details.watched).toEqual(['2020-05-01T00:00:00Z'])
    expect(details.notes).toEqual(['Great'])
  })

  it('tolerates a sparse answer', () => {
    expect(toDetails({}, 'http://f').cast).toEqual([])
  })
})

describe('fetchEntries', () => {
  it('pages through every type and drops duplicates', async () => {
    const asked: string[] = []
    const entries = await fetchEntries(async (path) => {
      asked.push(path)
      const [type, query] = path.split('/?')
      const offset = Number(new URLSearchParams(query).get('offset'))
      const total = type === 'movie' ? 5 : 1
      const ids = type === 'anime' ? ['tv-0'] : [`${type}-${offset}`, `${type}-${offset + 1}`]
      return Response.json({
        pagination: { total },
        results: ids.slice(0, total - offset).map((item_id) => entry({ item_id })),
      })
    })
    expect(entries.map((e) => e.item_id).sort()).toEqual(
      ['game-0', 'movie-0', 'movie-1', 'movie-2', 'movie-3', 'movie-4', 'tv-0'].sort(),
    )
    expect(asked).toHaveLength(6)
  })
})
