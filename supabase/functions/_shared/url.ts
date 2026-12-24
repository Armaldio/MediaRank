// Validation of the Floppy address typed by a user. The function fetches it, so
// by default it must not reach the server's own network.

const INTERNAL_NAME = /(^|\.)(localhost|local|internal|lan|home|arpa)$/

export function isPrivateAddress(address: string) {
  if (address.includes(':')) {
    // IPv6: only global unicast (2000::/3) is public.
    return !/^[23]/.test(address)
  }
  const [a, b] = address.split('.').map(Number)
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  )
}

/** Returns the normalised address, or null when it is not allowed. */
export function checkFloppyUrl(input: string, allowPrivate = false): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.username || url.password || url.search || url.hash) return null
  if (url.protocol !== 'https:' && !(allowPrivate && url.protocol === 'http:')) return null
  if (!allowPrivate) {
    const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '')
    const literal = host.includes(':') || /^[\d.]+$/.test(host)
    if (literal ? isPrivateAddress(host) : !host.includes('.') || INTERNAL_NAME.test(host)) {
      return null
    }
  }
  return url.href.replace(/\/$/, '')
}
