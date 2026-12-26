/** OpenSkill's default `beta`: how much mu a choice may waver by. */
const SCALE = 25 / 6
/** The fit stops once no title moves by more than this much mu. */
const PRECISION = 1e-3
const MAX_ROUNDS = 200

/** Where a title is expected to be before looking at its matches. */
export interface Prior {
  mu: number
  sigma: number
  /** Matches before this position in the history no longer pull it. */
  from?: number
}

export interface Game {
  /** Best first. */
  ids: string[]
  tie: boolean
}

/**
 * The mu of each title that best explains all the matches at once, each title
 * being held near its prior (Plackett-Luce, maximum a posteriori).
 *
 * Unlike a replay, where a match only moves its own players, this carries over:
 * once B has beaten C, the earlier win of A over B counts for more.
 *
 * `guess` is where to start searching from: the closer, the faster.
 */
export function fit(
  priors: ReadonlyMap<string, Prior>,
  games: Game[],
  guess?: ReadonlyMap<string, number>,
) {
  // Titles are numbered: this runs after every match, over the whole history.
  const ids = [...priors.keys()]
  const index = new Map(ids.map((id, i) => [id, i]))
  const mu = Float64Array.from(ids, (id) => guess?.get(id) ?? priors.get(id)!.mu)
  const played: { players: number[]; tie: boolean }[][] = ids.map(() => [])
  games.forEach((game, position) => {
    const players = game.ids.map((id) => index.get(id)!)
    for (const i of players) {
      if (position >= (priors.get(ids[i])!.from ?? 0)) played[i].push({ players, tie: game.tie })
    }
  })
  const active = ids.flatMap((id, i) => (played[i].length ? [{ i, ...priors.get(id)! }] : []))

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let moved = 0
    for (const { i, mu: expected, sigma } of active) {
      const own = mu[i]
      // Slope and curvature of the log-posterior along this title.
      let slope = (expected - own) / sigma ** 2
      let curve = 1 / sigma ** 2
      for (const { players, tie } of played[i]) {
        if (tie) {
          // Half a win and half a loss against each of the others.
          for (const other of players) {
            if (other === i) continue
            const win = 1 / (1 + Math.exp((mu[other] - own) / SCALE))
            slope += (0.5 - win) / SCALE
            curve += (win * (1 - win)) / SCALE ** 2
          }
          continue
        }
        // One choice of the best among those left, down to the place of the title.
        const place = players.indexOf(i)
        for (let stage = 0; stage <= Math.min(place, players.length - 2); stage++) {
          let total = 0
          for (let j = stage; j < players.length; j++) {
            total += Math.exp((mu[players[j]] - own) / SCALE)
          }
          const chance = 1 / total
          slope += ((stage === place ? 1 : 0) - chance) / SCALE
          curve += (chance * (1 - chance)) / SCALE ** 2
        }
      }
      // Newton's step, bounded so that a lopsided history cannot overshoot.
      const step = Math.max(-SCALE, Math.min(SCALE, slope / curve))
      mu[i] = own + step
      moved = Math.max(moved, Math.abs(step))
    }
    if (moved < PRECISION) break
  }
  return new Map(ids.map((id, i) => [id, mu[i]]))
}
