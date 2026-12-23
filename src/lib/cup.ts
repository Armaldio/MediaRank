import type { Match } from './types'

/** A single-elimination tournament. Each duel is an ordinary match of the history. */
export interface Cup {
  /** A power of two, in bracket order. */
  entrants: string[]
  /** The matches of the duels played so far, in order. */
  matchIds: string[]
}

export const CUP_SIZE = 16

/** `CUP_SIZE` titles drawn from the pool, or the largest power of two it can fill. */
export function newCup(pool: string[], random: () => number = Math.random): Cup | null {
  if (pool.length < 2) return null
  const size = Math.min(CUP_SIZE, 2 ** Math.floor(Math.log2(pool.length)))
  const left = [...pool]
  const entrants = Array.from(
    { length: size },
    () => left.splice(Math.floor(random() * left.length), 1)[0],
  )
  return { entrants, matchIds: [] }
}

/**
 * Where the tournament stands, read from the history: a duel undone elsewhere
 * takes the following ones with it.
 */
export function bracket({ entrants, matchIds }: Cup, matches: Match[]) {
  const byId = new Map(matches.map((m) => [m.id, m]))
  // Entrants then winners: duel `i` opposes places `2i` and `2i + 1`.
  const queue = [...entrants]
  let played = 0
  for (const id of matchIds) {
    const winner = byId.get(id)?.ranking[0]
    const pair = queue.slice(2 * played, 2 * played + 2)
    if (!winner || !pair.includes(winner)) break
    queue.push(winner)
    played++
  }
  const total = entrants.length - 1
  if (played === total) return { played, total, champion: queue[queue.length - 1], pair: null }

  // Find the round of the next duel.
  let size = entrants.length / 2
  let first = 0
  while (played >= first + size) {
    first += size
    size /= 2
  }
  return {
    played,
    total,
    champion: null,
    pair: queue.slice(2 * played, 2 * played + 2),
    /** Titles still in at the start of this round, and the duel within it. */
    round: { titles: size * 2, duel: played - first + 1, duels: size },
  }
}
