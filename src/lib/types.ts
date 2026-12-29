/** A film from the Floppy library. */
export interface Movie {
  /** Floppy `item_id`, e.g. `movie/tmdb/603`. Stable across rewatches. */
  id: string
  title: string
  year: number | null
  poster: string | null
  /** Floppy rating on its 0–10 scale, or null when the film is not rated. */
  score: number | null
  /** When it was last finished, when Floppy knows. */
  watchedAt: string | null
  /** Series and seasons: how many episodes were watched. */
  episodes?: number
  /** Series only: when each of its completed seasons was finished. */
  seasonsFinished?: string[]
  /** For the profile, on kinds whose listing has them. */
  genres?: string[]
  makers?: string[]
}

/**
 * One duel or top 3: film ids, best first. With five ids it is a best and worst:
 * only the first and the last say something, the three others are not ordered.
 */
export interface Match {
  id: string
  ranking: string[]
  /** Both titles are level: the order of `ranking` then means nothing. */
  tie?: boolean
  createdAt: string
}

/** Titles per match; 5 is a best and worst. */
export type Mode = 2 | 3 | 5
