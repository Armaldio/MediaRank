import { describe, expect, it } from 'vitest'
import type { Details } from '../../supabase/functions/_shared/library'
import { artwork } from './describe'
import type { Movie } from './types'

const film = { id: 'movie/x/a', poster: 'poster.jpg' } as Movie
const page = (backdrop: string | null) => ({ backdrop }) as Details

describe('artwork', () => {
  it('waits for the page instead of showing the poster first', () => {
    expect(artwork(film)).toBeNull()
  })

  it('shows the backdrop, or the poster when there is none', () => {
    expect(artwork(film, page('wide.jpg'))).toBe('wide.jpg')
    expect(artwork(film, page(null))).toBe('poster.jpg')
  })

  it('falls back to the poster when the page cannot be fetched', () => {
    expect(artwork(film, undefined, true)).toBe('poster.jpg')
  })
})
