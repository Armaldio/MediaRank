export const KINDS = ['movie', 'tv', 'season', 'game', 'boardgame', 'book'] as const
export type Kind = (typeof KINDS)[number]

export const kindLabels: Record<Kind, string> = {
  movie: 'Films',
  tv: 'Series',
  season: 'Seasons',
  game: 'Games',
  boardgame: 'Board games',
  book: 'Books',
}

/** An id starts with its type: `movie/tmdb/603`. Manga and comics are ranked with books. */
export function kindOf(id: string): Kind {
  const type = id.slice(0, id.indexOf('/'))
  if (type === 'anime') return 'tv'
  return type === 'manga' || type === 'comic' ? 'book' : (type as Kind)
}

/** Shared by a series and its seasons (`source/id`); the id itself for the rest. */
export function familyOf(id: string) {
  const [type, source, media] = id.split('/')
  return ['tv', 'anime', 'season'].includes(type) ? `${source}/${media}` : id
}

export const seasonNumber = (id: string) => Number(id.split('/')[3])
