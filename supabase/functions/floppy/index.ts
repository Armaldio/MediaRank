// Read-only proxy to Floppy. Floppy sends no CORS headers, so the browser cannot
// call it directly. The instance address and API token are read from the user's
// own row; FLOPPY_URL is the server-wide default address.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import { corsHeaders } from '../_shared/cors.ts'
import { toDetails, toMovies, type FloppyEntry } from '../_shared/library.ts'
import { checkFloppyUrl, isPrivateAddress } from '../_shared/url.ts'

const PAGE_SIZE = 100
/** `item_id` of a film; nothing else may end up in the requested path. */
const FILM_ID = /^movie\/[a-z]+\/[A-Za-z0-9-]+$/

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

/** Best effort against a public name that points into the server's network. */
async function resolvesToPrivate(url: string) {
  const host = new URL(url).hostname
  for (const type of ['A', 'AAAA'] as const) {
    try {
      if ((await Deno.resolveDns(host, type)).some(isPrivateAddress)) return true
    } catch {
      // No record of this type, or DNS lookups unavailable in this runtime.
    }
  }
  return false
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })

  const authorization = req.headers.get('Authorization') ?? ''
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authorization } } },
  )
  const { data: auth } = await supabase.auth.getUser(authorization.replace(/^Bearer /, ''))
  if (!auth.user) return reply({ error: 'unauthorized' }, 401)

  const { data: preferences } = await supabase
    .from('user_preferences')
    .select('floppy_url, floppy_token')
    .eq('user_id', auth.user.id)
    .maybeSingle()
  if (!preferences?.floppy_token) return reply({ error: 'not_connected' })

  const allowPrivate = Deno.env.get('FLOPPY_ALLOW_PRIVATE') === 'true'
  const serverUrl = Deno.env.get('FLOPPY_URL')?.replace(/\/$/, '')
  let floppyUrl = serverUrl
  let publicUrl = Deno.env.get('FLOPPY_PUBLIC_URL') || serverUrl
  if (preferences.floppy_url) {
    const checked = checkFloppyUrl(preferences.floppy_url, allowPrivate)
    if (!checked || (!allowPrivate && (await resolvesToPrivate(checked)))) {
      return reply({ error: 'bad_url' })
    }
    floppyUrl = publicUrl = checked
  }
  if (!floppyUrl || !publicUrl) return reply({ error: 'not_configured' })

  const { film } = await req.json().catch(() => ({}))
  if (film !== undefined && !(typeof film === 'string' && FILM_ID.test(film))) {
    return reply({ error: 'bad_request' }, 400)
  }
  const get = (path: string) =>
    fetch(`${floppyUrl}/api/v1/media/${path}`, {
      headers: { 'X-API-Key': preferences.floppy_token! },
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    })

  try {
    if (film) {
      const response = await get(`${film}/`)
      if (!response.ok) return reply({ error: 'unreachable' })
      return reply({ details: toDetails(await response.json(), floppyUrl, publicUrl) })
    }
    const entries: FloppyEntry[] = []
    for (let more = true; more; ) {
      const response = await get(`movie/?limit=${PAGE_SIZE}&offset=${entries.length}`)
      if (response.status === 401 || response.status === 403) return reply({ error: 'bad_token' })
      if (!response.ok) return reply({ error: 'unreachable' })
      const page = await response.json()
      entries.push(...page.results)
      more = Boolean(page.pagination.next) && page.results.length > 0
    }
    return reply({
      movies: toMovies(entries, floppyUrl, publicUrl),
    })
  } catch (error) {
    console.error('Floppy request failed', error)
    return reply({ error: 'unreachable' })
  }
})
