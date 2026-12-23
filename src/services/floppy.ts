import type { Movie } from '@/lib/types'
import { supabase } from './supabase'

export type FloppyError = 'not_configured' | 'not_connected' | 'bad_token' | 'unreachable'

export const floppyMessages: Record<FloppyError, string> = {
  not_configured: 'FLOPPY_URL is not configured on the server',
  not_connected: 'Floppy is not connected',
  bad_token: 'Floppy rejected the API token',
  unreachable: 'Floppy is unreachable',
}

export async function fetchLibrary(): Promise<{ movies: Movie[] } | { error: FloppyError }> {
  const { data, error } = await supabase.functions.invoke('floppy', { method: 'POST' })
  if (error || !data) return { error: 'unreachable' }
  return data
}
