export const KINDS = ['movie', 'tv', 'game'] as const
export type Kind = (typeof KINDS)[number]

export const kindLabels: Record<Kind, string> = { movie: 'Films', tv: 'Series', game: 'Games' }

/** A Floppy `item_id` starts with its type: `movie/tmdb/603`. */
export const kindOf = (id: string) => id.slice(0, id.indexOf('/')) as Kind
