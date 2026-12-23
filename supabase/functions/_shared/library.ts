// Pure Floppy → app mapping, shared by the Edge Function and the unit tests.

/** Floppy's status code for "Planning": the watchlist or backlog. */
const PLANNING = 0

export interface FloppyEntry {
  item_id: string
  score: number | string | null
  status: number | null
  end_date?: string | null
  progressed_at?: string | null
  item: {
    title: string
    localized_title?: string | null
    image?: string | null
    release_datetime?: string | null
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

/** Keeps what was started or rated; watchlist entries are not rankable. */
export function toMovies(entries: FloppyEntry[], floppyUrl: string, publicUrl = floppyUrl) {
  return entries
    .filter((e) => e.score !== null || (e.status !== null && e.status !== PLANNING))
    .map((e) => ({
      id: e.item_id,
      title: e.item.localized_title || e.item.title,
      year: e.item.release_datetime ? new Date(e.item.release_datetime).getUTCFullYear() : null,
      poster: posterUrl(e.item.image, floppyUrl, publicUrl),
      score: e.score === null ? null : Number(e.score),
      watchedAt: e.end_date ?? e.progressed_at ?? null,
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
    releaseDate: (info.release_date ?? info.first_air_date ?? null) as string | null,
    country: (info.country ?? null) as string | null,
    languages: (info.languages ?? []) as string[],
    certification: (info.certification || null) as string | null,
    studios: (info.studios ?? []) as string[],
    // Series
    seasons: (info.seasons ?? null) as number | null,
    episodes: (info.episodes ?? null) as number | null,
    // Games
    platforms: (info.platforms ?? []) as string[],
    companies: String(info.companies ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean),
    themes: (info.themes ?? []) as string[],
    hoursToBeat: played ? Math.round(played / 3600) : null,
    collection: (Object.keys(data.related ?? {}).find((k) => /collection|saga/i.test(k)) ??
      null) as string | null,
    publicScore: data.score == null ? null : Number(data.score),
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
