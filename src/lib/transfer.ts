import type { Match } from './types'

const FORMAT = 'movierank-duels'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The duel history as a file, to carry it to another server. No secret in it. */
export function toFile(matches: Match[]) {
  return JSON.stringify({ format: FORMAT, matches })
}

function isMatch(value: unknown): value is Match {
  const { id, ranking, tie, createdAt } = (value ?? {}) as Match
  return (
    typeof id === 'string' &&
    UUID.test(id) &&
    Array.isArray(ranking) &&
    (ranking.length === 2 || ranking.length === 3) &&
    ranking.every((item) => typeof item === 'string') &&
    (tie === undefined || typeof tie === 'boolean') &&
    !Number.isNaN(Date.parse(createdAt))
  )
}

/** Throws unless the whole file is readable: never import half a history. */
export function fromFile(text: string): Match[] {
  const file = JSON.parse(text)
  if (file?.format !== FORMAT || !Array.isArray(file.matches) || !file.matches.every(isMatch)) {
    throw new Error('Not a duel file')
  }
  return file.matches.map(({ id, ranking, tie, createdAt }: Match) => ({
    id,
    ranking,
    tie: tie ?? false,
    createdAt,
  }))
}
