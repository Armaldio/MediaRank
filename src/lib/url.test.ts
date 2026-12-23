import { describe, expect, it } from 'vitest'
import { checkFloppyUrl } from '../../supabase/functions/_shared/url'

describe('checkFloppyUrl', () => {
  it('accepts a public https address', () => {
    expect(checkFloppyUrl(' https://floppy.example.com/ ')).toBe('https://floppy.example.com')
  })

  it.each([
    'http://floppy.example.com',
    'https://localhost',
    'https://floppy',
    'https://nas.local',
    'https://127.0.0.1',
    'https://2130706433',
    'https://10.0.0.4',
    'https://100.91.0.1',
    'https://192.168.1.2',
    'https://169.254.169.254',
    'https://[::1]',
    'https://[fd00::1]',
    'https://user:pass@floppy.example.com',
    'https://floppy.example.com/?a=1',
    'not a url',
  ])('rejects %s', (input) => {
    expect(checkFloppyUrl(input)).toBeNull()
  })

  it('allows a private instance when the server says so', () => {
    expect(checkFloppyUrl('http://100.91.0.1:8000', true)).toBe('http://100.91.0.1:8000')
  })
})
