import type { Movie } from '@/lib/types'
import type { Details } from '../../supabase/functions/_shared/library'
import { supabase } from './supabase'

export type FloppyError = 'not_configured' | 'bad_url' | 'not_connected' | 'bad_token' | 'unreachable'

export const floppyMessages: Record<FloppyError, string> = {
  not_configured: 'Floppy URL is missing',
  bad_url: 'This Floppy URL is not allowed',
  not_connected: 'Floppy is not connected',
  bad_token: 'Floppy rejected the API token',
  unreachable: 'Floppy is unreachable',
}

export async function fetchLibrary(): Promise<{ movies: Movie[] } | { error: FloppyError }> {
  const { data, error } = await supabase.functions.invoke('floppy', { method: 'POST' })
  if (error || !data) return { error: 'unreachable' }
  return data
}

export type { Details }

export async function fetchDetails(film: string): Promise<Details | null> {
  const { data, error } = await supabase.functions.invoke('floppy', { body: { film } })
  return error ? null : (data?.details ?? null)
}
