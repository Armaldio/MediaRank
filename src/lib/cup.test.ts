import { describe, expect, it } from 'vitest'
import { bracket, newCup } from './cup'
import type { Match } from './types'

const pool = Array.from({ length: 30 }, (_, i) => `movie/x/${i}`)

/** Plays the cup to the end, the first title of each pair winning. */
function play(cup: NonNullable<ReturnType<typeof newCup>>) {
  const matches: Match[] = []
  const rounds: number[] = []
  for (let state = bracket(cup, matches); state.pair; state = bracket(cup, matches)) {
    rounds.push(state.round!.titles)
    const id = String(matches.length)
    matches.push({ id, ranking: [...state.pair], createdAt: '' })
    cup.matchIds.push(id)
  }
  return { matches, rounds }
}

describe('cup', () => {
  it('draws 16 different titles, or the largest power of two', () => {
    expect(new Set(newCup(pool)!.entrants).size).toBe(16)
    expect(newCup(pool.slice(0, 11))!.entrants).toHaveLength(8)
    expect(newCup(pool.slice(0, 1))).toBeNull()
  })

  it('runs four rounds down to one champion', () => {
    const cup = newCup(pool)!
    const { matches, rounds } = play(cup)
    expect(rounds).toEqual([16, 16, 16, 16, 16, 16, 16, 16, 8, 8, 8, 8, 4, 4, 2])
    expect(bracket(cup, matches).champion).toBe(cup.entrants[0])
  })

  it('goes back to an undone duel', () => {
    const cup = newCup(pool)!
    const { matches } = play(cup)
    const state = bracket(cup, matches.filter((m) => m.id !== '3'))
    expect([state.played, state.pair]).toEqual([3, cup.entrants.slice(6, 8)])
  })
})
