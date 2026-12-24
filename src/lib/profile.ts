import { isValued, type RankedMovie } from './rating'

/** Weight of the overall average, so that a group of three does not top them all. */
const SHRINK = 5
/** Smaller groups say nothing about a taste. */
const MINIMUM = 3

export interface Group {
  name: string
  count: number
  /** Average value of its titles. */
  value: number
  /** The average pulled towards the overall one while the group is small. */
  score: number
}

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / (values.length || 1)

/** Titles grouped by the keys they carry, favourite groups first. */
export function groups(titles: RankedMovie[], keys: (title: RankedMovie) => string[]): Group[] {
  const valued = titles.filter(isValued)
  const byName = new Map<string, number[]>()
  for (const title of valued) {
    for (const name of new Set(keys(title))) {
      const values = byName.get(name)
      if (values) values.push(title.value)
      else byName.set(name, [title.value])
    }
  }
  const overall = average(valued.map((t) => t.value))
  return [...byName]
    .filter(([, values]) => values.length >= MINIMUM)
    .map(([name, values]) => {
      const count = values.length
      const value = average(values)
      return { name, count, value, score: (value * count + overall * SHRINK) / (count + SHRINK) }
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}

export const decade = (title: RankedMovie) =>
  title.year ? [`${Math.floor(title.year / 10) * 10}s`] : []

/** Smallest gap, on the 0–10 scale, worth calling a surprise. */
const GAP = 0.2

/** Titles the matches place well above or below their Floppy rating. */
export function surprises(titles: RankedMovie[], count = 5) {
  const gaps = titles
    .flatMap((title) =>
      title.score === null || !(title.matches || title.seasonShift) ? [] : [{ title, gap: title.value - title.score }],
    )
    .filter(({ gap }) => Math.abs(gap) >= GAP)
    .sort((a, b) => b.gap - a.gap)
  return [
    ...gaps.filter((g) => g.gap > 0).slice(0, count),
    ...gaps.filter((g) => g.gap < 0).reverse().slice(0, count),
  ]
}
