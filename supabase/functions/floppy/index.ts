// Read-only proxy to Floppy. Floppy sends no CORS headers, so the browser cannot
// call it directly. The instance address and API token are read from the user's
// own row; FLOPPY_URL is the server-wide default address.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import { corsHeaders } from '../_shared/cors.ts'
import { fetchEntries, FloppyHttpError } from '../_shared/fetch.ts'
import { detailPath, toDetails, toFacts, toMovies } from '../_shared/library.ts'
import { checkFloppyUrl, isPrivateAddress } from '../_shared/url.ts'

/** Bump when the mapping changes, so that devices download the library again. */
const FORMAT = 10

const MAX_FACTS = 40

/** Several pages, four at a time. Those Floppy cannot serve are left out. */
async function readFacts(
  get: (path: string) => Promise<Response>,
  wanted: { id: string; path: string }[],
) {
  const found: Record<string, ReturnType<typeof toFacts>> = {}
  let next = 0
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < wanted.length) {
        const { id, path } = wanted[next++]
        const response = await get(path)
        if ([401, 403].includes(response.status)) throw new FloppyHttpError(response.status)
        if (response.ok) found[id] = toFacts(id, await response.json())
        else await response.body?.cancel()
      }
    }),
  )
  return found
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

function failure(error: unknown) {
  if (error instanceof FloppyHttpError && [401, 403].includes(error.status)) {
    return { error: 'bad_token' }
  }
  console.error('Floppy request failed', error)
  return { error: 'unreachable' }
}

/** Sends what `run` reports as it goes, then what it returns, one `data:` line each. */
function stream(run: (send: (event: unknown) => void) => Promise<unknown>) {
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    async start(controller) {
      let open = true
      const send = (event: unknown) => {
        if (!open) return
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        } catch {
          // The app has gone away.
          open = false
        }
      }
      send(await run(send))
      if (open) controller.close()
    },
  })
  return new Response(body, {
    headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  })
}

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
    // The public key the app itself uses, whichever kind the project issues.
    req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY')!,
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

  const { film, facts, since, progress } = await req.json().catch(() => ({}))
  const path = detailPath(film)
  const wanted: { id: string; path: string }[] = Array.isArray(facts)
    ? facts.slice(0, MAX_FACTS).flatMap((id) => {
        const path = detailPath(id)
        return path ? [{ id, path }] : []
      })
    : []
  if ((film !== undefined && !path) || (facts !== undefined && !wanted.length)) {
    return reply({ error: 'bad_request' }, 400)
  }
  const get = (path: string) =>
    fetch(`${floppyUrl}/api/v1/media/${path}`, {
      headers: { 'X-API-Key': preferences.floppy_token! },
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    })

  try {
    if (path) {
      const response = await get(path)
      if (!response.ok) return reply({ error: 'unreachable' })
      return reply({ details: toDetails(await response.json(), floppyUrl, publicUrl) })
    }
    if (wanted.length) return reply({ facts: await readFacts(get, wanted) })
    // One cheap request tells whether anything changed since the last download.
    const activity = await get('../library/activity/')
    const revision = activity.ok
      ? `${FORMAT}:${floppyUrl}:${(await activity.json()).last_activity}`
      : null
    if (revision && since === revision) return reply({ unchanged: true })

    const download = async (onProgress?: (done: number, total: number) => void) => {
      const entries = await fetchEntries(get, onProgress)
      return { movies: toMovies(entries, floppyUrl, publicUrl), revision }
    }
    if (!progress) return reply(await download())
    return stream((send) =>
      download((done, total) => send({ progress: { done, total } })).catch(failure),
    )
  } catch (error) {
    return reply(failure(error))
  }
})
