import { readSync, type Progress } from '@/lib/events'
import type { Movie } from '@/lib/types'
import type { Details, Facts } from '../../supabase/functions/_shared/library'
import { supabase } from './supabase'

export type FloppyError = 'not_configured' | 'bad_url' | 'not_connected' | 'bad_token' | 'unreachable'

export const floppyMessages: Record<FloppyError, string> = {
  not_configured: 'Floppy URL is missing',
  bad_url: 'This Floppy URL is not allowed',
  not_connected: 'Floppy is not connected',
  bad_token: 'Floppy rejected the API token',
  unreachable: 'Floppy is unreachable',
}

type Library =
  | { movies: Movie[]; revision: string | null }
  | { unchanged: true }
  | { error: FloppyError }

/** `since` is the revision already held: nothing is downloaded if it still is current. */
export async function fetchLibrary(
  since: string | null,
  onProgress: (progress: Progress) => void,
): Promise<Library> {
  const { data, error } = await supabase.functions.invoke('floppy', {
    body: { since, progress: true },
  })
  if (error || !data) return { error: 'unreachable' }
  // A download is streamed, so that its progress can be shown.
  if (!(data instanceof Response)) return data
  const result = await readSync<Library>(data.body!, onProgress).catch(() => null)
  return result ?? { error: 'unreachable' }
}

export type { Details, Facts }

export async function fetchDetails(film: string): Promise<Details | null> {
  const { data, error } = await supabase.functions.invoke('floppy', { body: { film } })
  return error ? null : (data?.details ?? null)
}

/** Null when Floppy cannot be asked at all. */
export async function fetchFacts(films: string[]): Promise<Record<string, Facts> | null> {
  const { data, error } = await supabase.functions.invoke('floppy', { body: { facts: films } })
  return error ? null : (data?.facts ?? null)
}
