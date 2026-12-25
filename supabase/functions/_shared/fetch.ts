import type { FloppyEntry } from './library.ts'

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
 * Minutes played per game, over all its sessions: the library has one entry per
 * game, with the time of its newest session only.
 */
async function playtimes(get: Get) {
  const minutes = new Map<string, number>()
  let offset = 0
  let total = 1
  while (offset < total) {
    const { pagination, results } = await page(get, 'game', offset, '&separate_entries=1')
    if (!results.length) break
    for (const { item_id, progress } of results) {
      minutes.set(item_id, (minutes.get(item_id) ?? 0) + (progress ?? 0))
    }
    offset += results.length
    total = pagination.total
  }
  return minutes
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
  const minutes = await playtimes(get)
  // An anime can also be listed as a series.
  return [...new Map(pages.flatMap((p) => p.results).map((e) => [e.item_id, e])).values()].map(
    (e) => (minutes.has(e.item_id) ? { ...e, progress: minutes.get(e.item_id) } : e),
  )
}
