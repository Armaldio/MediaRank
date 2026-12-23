// Read-only proxy to Floppy. Floppy sends no CORS headers, so the browser cannot
// call it directly. The instance address is server configuration (never taken
// from the request) and each user's API token is read from their own row.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import { corsHeaders } from '../_shared/cors.ts'
import { toMovies, type FloppyEntry } from '../_shared/library.ts'

const PAGE_SIZE = 100

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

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

  const floppyUrl = Deno.env.get('FLOPPY_URL')?.replace(/\/$/, '')
  if (!floppyUrl) return reply({ error: 'not_configured' })

  const { data: preferences } = await supabase
    .from('user_preferences')
    .select('floppy_token')
    .eq('user_id', auth.user.id)
    .maybeSingle()
  if (!preferences?.floppy_token) return reply({ error: 'not_connected' })

  try {
    const entries: FloppyEntry[] = []
    for (let more = true; more; ) {
      const response = await fetch(
        `${floppyUrl}/api/v1/media/movie/?limit=${PAGE_SIZE}&offset=${entries.length}`,
        {
          headers: { 'X-API-Key': preferences.floppy_token },
          redirect: 'error',
          signal: AbortSignal.timeout(20_000),
        },
      )
      if (response.status === 401 || response.status === 403) return reply({ error: 'bad_token' })
      if (!response.ok) return reply({ error: 'unreachable' })
      const page = await response.json()
      entries.push(...page.results)
      more = Boolean(page.pagination.next) && page.results.length > 0
    }
    return reply({
      movies: toMovies(entries, floppyUrl, Deno.env.get('FLOPPY_PUBLIC_URL') || floppyUrl),
    })
  } catch (error) {
    console.error('Floppy request failed', error)
    return reply({ error: 'unreachable' })
  }
})
