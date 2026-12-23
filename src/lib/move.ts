/** A copy of `items` with the one at `from` moved to `to`. */
export function move<T>(items: T[], from: number, to: number): T[] {
  const copy = [...items]
  copy.splice(to, 0, ...copy.splice(from, 1))
  return copy
}
