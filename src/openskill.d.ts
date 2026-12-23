// openskill 2.x ships no types; only what the app uses is declared.
declare module 'openskill' {
  export interface Rating {
    mu: number
    sigma: number
  }
  export function rating(init?: Partial<Rating>): Rating
  /** Teams are given best first; returns them updated, in the same order. */
  export function rate(teams: Rating[][]): Rating[][]
}
