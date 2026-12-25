// Pure Floppy → app mapping, shared by the Edge Function and the unit tests.

/** Floppy's status code for "Planning": the watchlist or backlog. */
const PLANNING = 0
const COMPLETED = 3

export interface FloppyEntry {
  item_id: string
  score: number | string | null
  status: number | null
  end_date?: string | null
  /** Episodes watched for series and seasons, minutes played for games. */
  progress?: number | null
  /** Games: one of their sessions was started, whatever this entry says. */
  started?: boolean
  item: {
    title: string
    localized_title?: string | null
    image?: string | null
    release_datetime?: string | null
    media_type?: string
    season_number?: number | null
    genres?: string[] | null
    studios?: string[] | null
    authors?: string[] | null
  }
}

function posterUrl(image: string | null | undefined, floppyUrl: string, publicUrl: string) {
  // Floppy uses an inline SVG placeholder when it has no artwork.
  if (!image || image.startsWith('data:')) return null
  const url = new URL(image, floppyUrl)
  // IGDB originals are huge; this size is plenty for a phone.
  if (url.hostname === 'images.igdb.com') {
    url.pathname = url.pathname.replace('/t_original/', '/t_cover_big_2x/')
  }
  // Images archived by Floppy carry the address the proxy used to reach it.
  if (url.origin === new URL(floppyUrl).origin) {
    return new URL(url.pathname + url.search, publicUrl).href
  }
  return url.href
}

/** `item_id` of a title, as the app knows it; nothing else may end up in a requested path. */
const TITLE_ID =
  /^((movie|tv|game|boardgame|book|manga|comic)\/[a-z]+\/[A-Za-z0-9-]+|season\/[a-z]+\/[A-Za-z0-9-]+\/\d+)$/

/** Floppy's detail page of a title, or null when the id is not one. */
export function detailPath(id: unknown) {
  if (typeof id !== 'string' || !TITLE_ID.test(id)) return null
  return `${id.replace(/^season\//, 'tv/')}/`
}

/**
 * Floppy files a season under its series (`tv/tmdb/1396/2`, titled like the
 * series). The app ranks seasons apart, so they get their own prefix and name.
 */
function identity(e: FloppyEntry) {
  const title = e.item.localized_title || e.item.title
  if (e.item.media_type !== 'season') return { id: e.item_id, title }
  const n = e.item.season_number
  return {
    id: e.item_id.replace(/^tv\//, 'season/'),
    title: `${title} · ${n === 0 ? 'Specials' : `Season ${n}`}`,
  }
}

function tags({ item_id, item }: FloppyEntry) {
  if (/^(movie|game|boardgame)\//.test(item_id)) return {}
  const makers = /^(tv|anime)\//.test(item_id) ? item.studios : item.authors
  return {
    ...(item.genres?.length && { genres: item.genres }),
    ...(makers?.length && { makers: [...new Set(makers)].slice(0, 3) }),
  }
}

/**
 * Series and seasons Floppy calls in progress or completed without a single
 * episode watched, some not even released. A dropped series can also read 0:
 * its seasons then tell that it was started.
 */
function unwatched(entries: FloppyEntry[]) {
  const started = new Set(
    entries
      .filter((e) => e.item.media_type === 'season' && e.progress)
      .map((e) => e.item_id.slice(0, e.item_id.lastIndexOf('/'))),
  )
  return (e: FloppyEntry) =>
    /^(tv|anime)\//.test(e.item_id) && e.progress === 0 && !started.has(e.item_id)
}

/** When each season of a series was completed, oldest first. */
function finishedSeasons(entries: FloppyEntry[]) {
  // A series and its seasons share `source/id`, whatever their type is called.
  const bySeries = new Map<string, string[]>()
  for (const e of entries) {
    if (e.item.media_type !== 'season' || e.status !== COMPLETED || !e.progress || !e.end_date) {
      continue
    }
    const series = e.item_id.split('/').slice(1, 3).join('/')
    bySeries.set(series, [...(bySeries.get(series) ?? []), e.end_date].sort())
  }
  return (e: FloppyEntry) =>
    /^(tv|anime)\//.test(e.item_id) && e.item.media_type !== 'season'
      ? bySeries.get(e.item_id.split('/').slice(1, 3).join('/'))
      : undefined
}

/** Time was played, or the status says more than planned. */
export const isStarted = (e: FloppyEntry) =>
  (e.progress ?? 0) > 0 || (e.status !== null && e.status !== PLANNING)

/**
 * Not out yet, with no sign it was tried anyway (early access, preview): whatever
 * its status says, it cannot have been started.
 */
const isUpcoming = (e: FloppyEntry) =>
  Date.parse(e.item.release_datetime ?? '') > Date.now() && e.score === null && !e.progress

/**
 * Keeps what was started or rated; watchlist entries are not rankable. Games are
 * kept only once started, finished or not: some never end.
 */
export function toMovies(entries: FloppyEntry[], floppyUrl: string, publicUrl = floppyUrl) {
  const neverWatched = unwatched(entries)
  const seasonsOf = finishedSeasons(entries)
  return entries
    .filter((e) => {
      if (isUpcoming(e)) return false
      if (e.item_id.startsWith('game/')) return e.started || isStarted(e)
      if (e.score !== null) return true
      return e.status !== null && e.status !== PLANNING && !neverWatched(e)
    })
    .map((e) => ({
      ...identity(e),
      year: e.item.release_datetime ? new Date(e.item.release_datetime).getUTCFullYear() : null,
      poster: posterUrl(e.item.image, floppyUrl, publicUrl),
      score: e.score === null ? null : Number(e.score),
      // Not progressed_at, which can be the day of an import. A series is as
      // fresh as its latest season.
      watchedAt: [e.end_date, ...(seasonsOf(e) ?? [])].filter(Boolean).sort().pop() ?? null,
      ...(seasonsOf(e) && { seasonsFinished: seasonsOf(e) }),
      ...(/^(tv|anime)\//.test(e.item_id) && e.progress && { episodes: e.progress }),
      // For the profile. Films, games and board games use their pages instead.
      ...tags(e),
    }))
}

type Raw = Record<string, any>

const names = (people: Raw[]) => [...new Set(people.map((p) => String(p.name)))]

/** Everything that helps to remember a title, from Floppy's detail page. */
export function toDetails(data: Raw, floppyUrl: string, publicUrl = floppyUrl) {
  const info: Raw = data.details ?? {}
  const crew: Raw[] = data.crew ?? []
  const plays: Raw[] = data.consumptions ?? []
  const image = (value: string | null) => posterUrl(value, floppyUrl, publicUrl)
  const played: number | undefined = info.provider_game_lengths?.igdb?.summary?.normally_seconds
  return {
    synopsis: (data.synopsis || '') as string,
    genres: (data.genres ?? []) as string[],
    backdrop: image(data.backdrop),
    runtime: (info.runtime ?? null) as string | null,
    releaseDate: (info.release_date ?? info.first_air_date ?? info.start_date ?? null) as
      | string
      | null,
    country: (info.country ?? null) as string | null,
    languages: (info.languages ?? []) as string[],
    certification: (info.certification || null) as string | null,
    studios: (info.studios ?? []) as string[],
    // Series
    seasons: (info.seasons ?? null) as number | null,
    episodes: (info.episodes ?? null) as number | null,
    episodeList: ((data.related?.episodes ?? []) as Raw[]).map(({ item }) => ({
      number: Number(item.episode_number),
      title: String(item.localized_title || item.title),
      image: image(item.image?.replace('/w500/', '/w300/') ?? null),
    })),
    // Games
    platforms: (info.platforms ?? []) as string[],
    companies: String(info.companies ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean),
    themes: (info.themes ?? []) as string[],
    hoursToBeat: played ? Math.round(played / 3600) : null,
    // Board games
    players: info.players?.length ? [...new Set(info.players as string[])].join('–') : null,
    playtime: (info.playtime || null) as number | null,
    designers: (info.designers ?? []) as string[],
    publishers: ([info.publishers ?? []].flat() as string[]).filter(Boolean),
    // Manga
    chapters: (info.number_of_chapters ?? null) as number | null,
    collection: (Object.keys(data.related ?? {}).find((k) => /collection|saga/i.test(k)) ??
      null) as string | null,
    // Floppy sends 0 when nobody has voted.
    publicScore: data.score ? Number(data.score) : null,
    directors: names(crew.filter((p) => p.role === 'Director')).slice(0, 4),
    writers: names(crew.filter((p) => p.department === 'Writing')).slice(0, 6),
    cast: ((data.cast ?? []) as Raw[]).slice(0, 12).map((p) => ({
      name: String(p.name),
      role: (p.role || '') as string,
      image: image(p.image),
    })),
    watched: plays.flatMap((p) => (p.end_date ? [String(p.end_date)] : [])).sort(),
    notes: plays.flatMap((p) => (p.notes ? [String(p.notes)] : [])),
  }
}

export type Details = ReturnType<typeof toDetails>

/** What the profile needs from a page: genres, and who made it. */
export function toFacts(id: string, data: Raw) {
  const details = toDetails(data, 'http://unused.invalid')
  const makers = id.startsWith('movie/')
    ? details.directors
    : id.startsWith('game/')
      ? details.companies
      : details.designers
  return { genres: details.genres, makers: makers.slice(0, 3) }
}

export type Facts = ReturnType<typeof toFacts>
