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
  return type === 'manga' || type === 'comic' ? 'book' : (type as Kind)
}
