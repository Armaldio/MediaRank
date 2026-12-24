import { describe, expect, it } from 'vitest'
import { fromFile, toFile } from './transfer'

const match = {
  id: '3f2b8c1e-9a4d-4c55-8f0e-2b1d7a6c9e10',
  ranking: ['movie/tmdb/603', 'movie/tmdb/238'],
  tie: true,
  createdAt: '2026-12-23T20:00:00.000Z',
}

describe('duel file', () => {
  it('keeps the history as it was', () => {
    expect(fromFile(toFile([match]))).toEqual([match])
  })

  it('rejects another file, or one with a broken duel', () => {
    expect(() => fromFile('type,overall_rank')).toThrow()
    expect(() => fromFile('{"matches":[]}')).toThrow('Not a duel file')
    expect(() => fromFile(toFile([match, { ...match, ranking: ['one'] }]))).toThrow('Not a duel file')
    expect(() => fromFile(toFile([{ ...match, id: '1' }]))).toThrow('Not a duel file')
  })
})
