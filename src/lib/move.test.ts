import { describe, expect, it } from 'vitest'
import { move } from './move'

describe('move', () => {
  it('moves an item down and up', () => {
    expect(move(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(move(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
  })

  it('leaves the original untouched', () => {
    const items = ['a', 'b']
    move(items, 0, 1)
    expect(items).toEqual(['a', 'b'])
  })
})
