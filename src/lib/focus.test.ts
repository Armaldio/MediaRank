import { describe, expect, it } from 'vitest'
import { afterDuel, isSettled, skipRival, startFocus, undoDuel, type Focus } from './focus'
import { rateLibrary } from './rating'
import type { Movie } from './types'

const movie = (name: string, score: number): Movie => ({
  id: `game/x/${name}`,
  score,
  title: name,
  year: null,
  poster: null,
  watchedAt: null,
})
const titles = rateLibrary(
  Array.from({ length: 11 }, (_, score) => movie(`g${score}`, score)),
  [],
)
const title = (name: string) => titles.find((t) => t.title === name)!
const first = () => 0

const after = (values: number[], start = 5): Focus => ({
  id: 'game/x/g5',
  rival: null,
  start,
  duels: values.map((value, i) => ({ matchId: String(i), rival: String(i), value })),
  skipped: [],
})

describe('isSettled', () => {
  it('asks for a few duels even if the value does not move', () => {
    expect(isSettled(after([5, 5, 5, 5]))).toBe(false)
    expect(isSettled(after([5, 5, 5, 5, 5]))).toBe(true)
  })

  it('goes on while the value moves', () => {
    expect(isSettled(after([5, 6, 7, 8, 9]))).toBe(false)
    expect(isSettled(after([5, 6, 7, 8, 7.5, 7.8]))).toBe(true)
  })

  it('stops at twelve duels whatever happens', () => {
    expect(isSettled(after([1, 9, 1, 9, 1, 9, 1, 9, 1, 9, 1, 9]))).toBe(true)
  })
})

describe('targeted duels', () => {
  it('meets the closest titles, each once', () => {
    let focus = startFocus(title('g5'), titles, first)
    const met: string[] = []
    for (let i = 0; i < 4; i++) {
      met.push(focus.rival!)
      focus = afterDuel(focus, String(i), 5, titles, first)
    }
    expect(met.map((id) => id.split('/')[2]).sort()).toEqual(['g3', 'g4', 'g6', 'g7'])
  })

  it('does not propose a skipped rival again', () => {
    const focus = startFocus(title('g5'), titles, first)
    const next = skipRival(focus, titles, first)
    expect(next.rival).not.toBe(focus.rival)
    expect(next.duels).toEqual([])
    expect(afterDuel(next, 'm', 5, titles, first).rival).not.toBe(focus.rival)
  })

  it('is over when nobody is left to meet', () => {
    const two = [title('g5'), title('g6')]
    const focus = startFocus(two[0], two, first)
    expect(afterDuel(focus, 'm', 6, two, first).rival).toBeNull()
  })

  it('undoes a duel and brings its rival back', () => {
    const focus = startFocus(title('g5'), titles, first)
    const played = afterDuel(focus, 'm', 6, titles, first)
    expect(undoDuel(played)).toEqual(focus)
  })
})
