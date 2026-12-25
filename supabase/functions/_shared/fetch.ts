import { isStarted, type FloppyEntry } from './library.ts'

/** Floppy's library types that are ranked: everything but single episodes. */
const TYPES = ['movie', 'tv', 'anime', 'season', 'game', 'boardgame', 'book', 'manga', 'comic']
const PAGE_SIZE = 100
/** Parallel requests: faster, without flooding a small server. */
const CONCURRENCY = 4

type Get = (path: string) => Promise<Response>
type Page = { pagination: { total: number }; results: FloppyEntry[] }

export class FloppyHttpError extends Error {
  constructor(readonly status: number) {
    super(`Floppy answered ${status}`)
  }
}

async function page(get: Get, type: string, offset: number, query = ''): Promise<Page> {
  const response = await get(`${type}/?limit=${PAGE_SIZE}&offset=${offset}${query}`)
  if (!response.ok) throw new FloppyHttpError(response.status)
  return response.json()
}

/**
 * Games with a started session. The library has one entry per game, which only
 * tells about its newest session: a planned replay would hide the earlier ones.
 */
async function startedGames(get: Get) {
  const started = new Set<string>()
  let offset = 0
  let total = 1
  while (offset < total) {
    const { pagination, results } = await page(get, 'game', offset, '&separate_entries=1')
    if (!results.length) break
    for (const session of results) if (isStarted(session)) started.add(session.item_id)
    offset += results.length
    total = pagination.total
  }
  return started
}

/** Every tracked entry of every type: first pages give the totals, the rest follows in parallel. */
export async function fetchEntries(
  get: Get,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<FloppyEntry[]> {
  const first = await Promise.all(TYPES.map((type) => page(get, type, 0)))
  const rest: [string, number][] = []
  first.forEach(({ pagination, results }, i) => {
    // Step by what was actually returned, in case the server caps the page size.
    for (let at = results.length; at > 0 && at < pagination.total; at += results.length) {
      rest.push([TYPES[i], at])
    }
  })

  const pages: Page[] = [...first]
  const total = first.reduce((sum, p) => sum + p.pagination.total, 0)
  let done = first.reduce((sum, p) => sum + p.results.length, 0)
  onProgress(done, total)
  let next = 0
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < rest.length) {
        const [type, offset] = rest[next++]
        const fetched = await page(get, type, offset)
        pages.push(fetched)
        done += fetched.results.length
        onProgress(done, total)
      }
    }),
  )
  const started = await startedGames(get)
  // An anime can also be listed as a series.
  return [...new Map(pages.flatMap((p) => p.results).map((e) => [e.item_id, e])).values()].map(
    (e) => (started.has(e.item_id) ? { ...e, started: true } : e),
  )
}
