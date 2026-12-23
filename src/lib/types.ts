/** A film from the Floppy library. */
export interface Movie {
  /** Floppy `item_id`, e.g. `movie/tmdb/603`. Stable across rewatches. */
  id: string
  title: string
  year: number | null
  poster: string | null
  /** Floppy rating on its 0–10 scale, or null when the film is not rated. */
  score: number | null
  watchedAt: string | null
}

/** One duel or top-3: film ids, best first. */
export interface Match {
  id: string
  ranking: string[]
  createdAt: string
}

export type Mode = 2 | 3
