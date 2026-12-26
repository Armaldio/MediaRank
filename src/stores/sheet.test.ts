import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSheetStore } from './sheet'

describe('title page', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('opens a title on top of another and goes back to it', () => {
    const sheet = useSheetStore()
    const choose = vi.fn()
    sheet.open('movie/x/a', choose)
    sheet.open('movie/x/b')
    expect([sheet.top?.id, sheet.top?.choose, sheet.depth]).toEqual(['movie/x/b', undefined, 2])
    sheet.back()
    expect(sheet.top).toEqual({ id: 'movie/x/a', choose })
    sheet.back()
    expect(sheet.top).toBeNull()
  })

  it('closes every page at once', () => {
    const sheet = useSheetStore()
    sheet.open('movie/x/a')
    sheet.open('movie/x/b')
    sheet.close()
    expect([sheet.top, sheet.depth]).toEqual([null, 0])
  })
})
