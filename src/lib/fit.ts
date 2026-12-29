/** How much mu a choice may waver by (OpenSkill's default `beta`). */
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

/** A match of five only says which title is the best and which is the worst. */
export const BEST_WORST = 5

export interface Fitted {
  mu: number
  sigma: number
}

/**
 * The `mu` and `sigma` of each title given all the matches at once. `mu` is the
 * most probable value (maximum a posteriori), where, with `β` = `SCALE`:
 *
 *   log P(mu) = − Σ titles (mu − prior.mu)² / 2·prior.sigma²  +  Σ matches log L
 *
 * and a choice of `w` among the titles `S` has probability
 * `p(w, S) = exp(mu_w / β) / Σ j∈S exp(mu_j / β)` (Plackett-Luce):
 *
 * - duel and top 3, `a > b > c`: `L = p(a, {a,b,c}) · p(b, {b,c})`
 * - tie: each pair counts as half a win and half a loss
 * - best and worst of five: `L = p(b, S) · p⁻(w, S − b)`, `p⁻` being `p` with `−mu`
 *
 * `sigma` is how sharply that maximum is held along the title (Laplace
 * approximation): `1 / sqrt(−∂² log P / ∂mu²)`. Each match a title could have won
 * or lost lowers it, the more so the less the outcome was known.
 *
 * Unlike a replay, where a match only moves its own players, this carries over:
 * once B has beaten C, the earlier win of A over B counts for more.
 *
 * `guess` is where to start searching from: the closer, the faster.
 */
export function fit(
  priors: ReadonlyMap<string, Prior>,
  games: Game[],
  guess?: ReadonlyMap<string, Fitted>,
): Map<string, Fitted> {
  // Titles are numbered: this runs after every match, over the whole history.
  const ids = [...priors.keys()]
  const index = new Map(ids.map((id, i) => [id, i]))
  const mu = Float64Array.from(ids, (id) => guess?.get(id)?.mu ?? priors.get(id)!.mu)
  const sigmas = Float64Array.from(ids, (id) => priors.get(id)!.sigma)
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
      /**
       * One choice among `players[from..to]`, of the highest (`sign` 1) or of the
       * lowest (`sign` −1), in which this title was or was not the one chosen.
       */
      const choice = (
        players: number[],
        from: number,
        to: number,
        chosen: boolean,
        sign: 1 | -1,
      ) => {
        let total = 0
        for (let j = from; j <= to; j++) {
          total += Math.exp((sign * (mu[players[j]] - own)) / SCALE)
        }
        const chance = 1 / total
        slope += (sign * ((chosen ? 1 : 0) - chance)) / SCALE
        curve += (chance * (1 - chance)) / SCALE ** 2
      }
      for (const { players, tie } of played[i]) {
        const place = players.indexOf(i)
        const last = players.length - 1
        if (tie) {
          // Half a win and half a loss against each of the others.
          for (const other of players) {
            if (other === i) continue
            const win = 1 / (1 + Math.exp((mu[other] - own) / SCALE))
            slope += (0.5 - win) / SCALE
            curve += (win * (1 - win)) / SCALE ** 2
          }
        } else if (players.length === BEST_WORST) {
          choice(players, 0, last, place === 0, 1)
          if (place > 0) choice(players, 1, last, place === last, -1)
        } else {
          // One choice of the best among those left, down to the place of the title.
          for (let stage = 0; stage <= Math.min(place, last - 1); stage++) {
            choice(players, stage, last, stage === place, 1)
          }
        }
      }
      sigmas[i] = 1 / Math.sqrt(curve)
      // Newton's step, bounded so that a lopsided history cannot overshoot.
      const step = Math.max(-SCALE, Math.min(SCALE, slope / curve))
      mu[i] = own + step
      moved = Math.max(moved, Math.abs(step))
    }
    if (moved < PRECISION) break
  }
  return new Map(ids.map((id, i) => [id, { mu: mu[i], sigma: sigmas[i] }]))
}
