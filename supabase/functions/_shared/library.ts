// Pure Floppy → app mapping, shared by the Edge Function and the unit tests.

/** Floppy's status code for "Completed". */
const COMPLETED = 3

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
  // Images archived by Floppy carry the address the proxy used to reach it.
  if (url.origin === new URL(floppyUrl).origin) {
    return new URL(url.pathname + url.search, publicUrl).href
  }
  return url.href
}

/** Keeps watched or rated films; watchlist entries are not rankable. */
export function toMovies(entries: FloppyEntry[], floppyUrl: string, publicUrl = floppyUrl) {
  return entries
    .filter((e) => e.status === COMPLETED || e.score !== null)
    .map((e) => ({
      id: e.item_id,
      title: e.item.localized_title || e.item.title,
      year: e.item.release_datetime ? new Date(e.item.release_datetime).getUTCFullYear() : null,
      poster: posterUrl(e.item.image, floppyUrl, publicUrl),
      score: e.score === null ? null : Number(e.score),
      watchedAt: e.end_date ?? e.progressed_at ?? null,
    }))
}
