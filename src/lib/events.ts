export interface Progress {
  done: number
  total: number
}

/**
 * Reads the `data:` lines of a sync: how far it is, then its result, which is
 * returned. Null when the stream stops before the result.
 */
export async function readSync<T>(
  stream: ReadableStream<Uint8Array>,
  onProgress: (progress: Progress) => void,
): Promise<T | null> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let result: T | null = null
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return result
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    // The last piece has no end of line yet.
    buffer = lines.pop()!
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const event = JSON.parse(line.slice(6))
      if (event.progress) onProgress(event.progress)
      else result = event
    }
  }
}
