import { describe, expect, it } from 'vitest'
import { readSync, type Progress } from './events'

/** A stream cut every `size` bytes, inside lines and characters. */
function stream(text: string, size: number) {
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size))
      controller.close()
    },
  })
}

const progress = 'data: {"progress":{"done":1,"total":2}}\n\n'

describe('readSync', () => {
  it('reports progress, then returns the result', async () => {
    const seen: Progress[] = []
    const text = `${progress}data: {"title":"Évanouis"}\n\n`
    expect(await readSync(stream(text, 3), (p) => seen.push(p))).toEqual({ title: 'Évanouis' })
    expect(seen).toEqual([{ done: 1, total: 2 }])
  })

  it('returns null when cut before the result', async () => {
    expect(await readSync(stream(`${progress}data: {"tit`, 100), () => {})).toBeNull()
  })
})
