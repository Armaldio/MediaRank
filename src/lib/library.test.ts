import { describe, expect, it } from 'vitest'
import { fetchEntries } from '../../supabase/functions/_shared/fetch'
import { toDetails, toFacts, toMovies, type FloppyEntry, detailPath } from '../../supabase/functions/_shared/library'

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

  it('leaves out what is not out yet, unless tried or rated', () => {
    const upcoming = (item_id: string, over: Partial<FloppyEntry> = {}) =>
      entry({ item_id, item: { title: item_id, release_datetime: '2999-01-01T00:00:00Z' }, ...over })
    const movies = toMovies(
      [
        upcoming('movie/tmdb/2'),
        upcoming('game/igdb/1', { status: 1 }),
        upcoming('game/igdb/2', { status: 1, progress: 30 }),
        upcoming('movie/tmdb/3', { score: 7 }),
      ],
      'http://f',
    )
    expect(movies.map((m) => m.id)).toEqual(['game/igdb/2', 'movie/tmdb/3'])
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
  it('remembers that a game was started in an earlier session', async () => {
    const session = (item_id: string, status: number) => entry({ item_id, status, progress: 0 })
    const entries = await fetchEntries(async (path) => {
      const results = !path.startsWith('game/')
        ? []
        : path.includes('separate_entries=1')
          ? [session('game/igdb/1', 0), session('game/igdb/1', 3), session('game/igdb/2', 0)]
          : [session('game/igdb/1', 0), session('game/igdb/2', 0)]
      return Response.json({ pagination: { total: results.length }, results })
    })
    expect(toMovies(entries, 'http://f').map((m) => m.id)).toEqual(['game/igdb/1'])
  })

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
    const single = ['tv', 'season', 'game', 'boardgame', 'book', 'manga', 'comic']
    expect(entries.map((e) => e.item_id).sort()).toEqual(
      [...[0, 1, 2, 3, 4].map((n) => `movie-${n}`), ...single.map((type) => `${type}-0`)].sort(),
    )
    // Nine first pages, two more of films, the game sessions; never the episodes.
    expect(asked).toHaveLength(12)
    expect(asked.some((path) => path.startsWith('episode'))).toBe(false)
  })
})

describe('seasons', () => {
  const season = (n: number) => ({
    item_id: `tv/tmdb/1396/${n}`,
    score: 8,
    status: 3,
    item: { title: 'Breaking Bad', media_type: 'season', season_number: n },
  })

  it('are told apart from their series', () => {
    const [two, specials] = toMovies([season(2), season(0)], 'https://floppy.test')
    expect([two.id, two.title]).toEqual(['season/tmdb/1396/2', 'Breaking Bad · Season 2'])
    expect(specials.title).toBe('Breaking Bad · Specials')
  })

  it('are asked to Floppy under their series', () => {
    expect(detailPath('season/tmdb/1396/2')).toBe('tv/tmdb/1396/2/')
    expect(detailPath('boardgame/bgg/48979')).toBe('boardgame/bgg/48979/')
  })

  it('leave no room for another path', () => {
    for (const id of ['season/tmdb/1396', 'movie/tmdb/1/2', 'movie/../x', 'episode/tmdb/1', 4]) {
      expect(detailPath(id)).toBeNull()
    }
  })
})

describe('profile tags', () => {
  const entry = (item_id: string, item: object) => ({
    item_id,
    score: 8,
    status: 3,
    item: { title: 't', ...item },
  })
  const item = { genres: ['Drama'], studios: ['S'], authors: ['A', 'A'] }

  it('takes genres and makers from the listing of series and books', () => {
    const [tv, manga, movie] = toMovies(
      ['tv/tmdb/1', 'manga/mal/1', 'movie/tmdb/1'].map((id) => entry(id, item)),
      'https://floppy.example.com',
    )
    expect([tv.makers, manga.makers, manga.genres]).toEqual([['S'], ['A'], ['Drama']])
    expect(movie).not.toHaveProperty('genres')
  })

  it('takes directors, companies or designers from a page', () => {
    const page = {
      genres: ['Drama'],
      crew: [{ name: 'D', role: 'Director' }],
      details: { companies: 'C1, C2', designers: ['G'] },
    }
    expect(toFacts('movie/tmdb/1', page)).toEqual({ genres: ['Drama'], makers: ['D'] })
    expect(toFacts('game/igdb/1', page).makers).toEqual(['C1', 'C2'])
    expect(toFacts('boardgame/bgg/1', page).makers).toEqual(['G'])
  })
})

describe('series never watched', () => {
  const entry = (item_id: string, progress: number, score: number | null = null) => ({
    item_id,
    score,
    status: 1,
    progress,
    item: {
      title: item_id,
      media_type: item_id.split('/').length > 3 ? 'season' : item_id.split('/')[0],
    },
  })

  it('leaves out series and seasons without an episode, unless rated or started', () => {
    const kept = toMovies(
      [
        entry('tv/tmdb/1', 0),
        entry('tv/tmdb/1/1', 0),
        entry('tv/tmdb/2', 0),
        entry('tv/tmdb/2/1', 4),
        entry('tv/tmdb/3', 0, 8),
      ],
      'https://floppy.example.com',
    )
    expect(kept.map((m) => m.id)).toEqual([
      'tv/tmdb/2',
      'season/tmdb/2/1',
      'tv/tmdb/3',
    ])
  })
})

describe('games', () => {
  const entry = (n: number, status: number, progress: number, score: number | null = null) => ({
    item_id: `game/igdb/${n}`,
    score,
    status,
    progress,
    item: { title: `${n}`, media_type: 'game' },
  })

  it('keeps those started, finished or not, and leaves out the planned ones', () => {
    const kept = toMovies(
      [
        entry(1, 3, 0), // finished, no time recorded
        entry(2, 1, 0), // in progress, no time recorded
        entry(3, 4, 5),
        entry(4, 0, 1), // planned, but played
        entry(5, 0, 0),
        entry(6, 0, 0, 8),
      ],
      'https://floppy.example.com',
    )
    expect(kept.map((m) => m.title)).toEqual(['1', '2', '3', '4'])
  })
})

describe('seasons of a series', () => {
  const entry = (item_id: string, status: number, end_date: string | null) => ({
    item_id,
    score: 8,
    status,
    end_date,
    progress: 5,
    item: { title: item_id, media_type: item_id.split('/').length > 3 ? 'season' : 'tv' },
  })

  it('dates a series by its completed seasons', () => {
    const [series, ...seasons] = toMovies(
      [
        entry('tv/tmdb/1', 1, '2025-01-01'),
        entry('tv/tmdb/1/2', 3, '2026-03-01'),
        entry('tv/tmdb/1/1', 3, '2025-01-01'),
        entry('tv/tmdb/1/3', 1, '2026-05-01'),
      ],
      'https://floppy.example.com',
    )
    expect(series.seasonsFinished).toEqual(['2025-01-01', '2026-03-01'])
    expect(series.watchedAt).toBe('2026-03-01')
    expect(seasons.every((s) => !('seasonsFinished' in s))).toBe(true)
  })
})
