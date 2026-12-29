# MovieRank

Rank the films of your [Floppy](https://github.com/dannyvfilms/Floppy) library through duels, top 3s
and best/worst of five.
Installable PWA, built for phones. Vue 3, TypeScript, Vite, Pinia, Supabase.

## How ratings work

Ratings are never stored: each device rebuilds them from the Floppy ratings and the match history.
Each title has a value `mu` and an uncertainty `sigma`, on OpenSkill's usual scale.

### Before any match

| Film                  | `mu0`                              | `sigma0` |
| --------------------- | ---------------------------------- | -------- |
| Rated `s` out of 10   | `25 + (s − 5) × 2.5`               | `25/6`   |
| Unrated               | the value for your median rating   | `25/3`   |

The value shown is `5 + (mu − 25) / 2.5`, kept between 0 and 10.

### The formula

Among the titles `S`, the chance that `w` is chosen as the best is (Plackett-Luce, `β = 25/6`):

```
p(w, S) = exp(mu_w / β) / Σ j∈S exp(mu_j / β)
```

and `p⁻(w, S)`, the chance that it is chosen as the worst, is the same with `−mu`. Each answer has a
likelihood `L`:

| Answer                              | `L`                                |
| ----------------------------------- | ---------------------------------- |
| Duel, `a` beats `b`                 | `p(a, {a,b})`                      |
| Top 3, `a > b > c`                  | `p(a, {a,b,c}) × p(b, {b,c})`      |
| Tie                                 | half a win and half a loss         |
| Best `b` and worst `w` of five `S`  | `p(b, S) × p⁻(w, S − b)`           |

`mu` is what best explains every answer at once, each title held near `mu0` (maximum a posteriori):

```
maximise   log P(mu) = − Σ titles (mu − mu0)² / (2 sigma0²) + Σ answers log L
```

`sigma` is how sharply that maximum is held (Laplace approximation, one title at a time):

```
sigma = 1 / √( −∂² log P / ∂mu² )
      = 1 / √( 1/sigma0² + Σ choices p (1 − p) / β² )
```

where `p` is the chance the title had in each choice it took part in. A choice with a known outcome
teaches little. `mu` is found by Newton steps, one title after the other (`src/lib/fit.ts`).

So once B has beaten C, the earlier win of A over B counts for more, and the order of the answers
does not matter. `sigma` drives the choice of the next match. A series reopened by a new season
starts over from the place it had: `mu0` is that place, `sigma0` is `0.75 × 25/3`.

A top 3 is ordered by dragging, then validated. **Best/Worst** shows five titles: pick the best and
the worst, nothing to order.

Films, series (anime included), seasons, games, board games and books (manga and comics included)
each have their own ranking. Single episodes and the watchlist are left out, as are unrated series and seasons with no episode
watched.

A game counts once started, finished or not: any status but planned, or some playtime. A planned
game never played is left out, even rated. So is a title not out yet, unless rated or played.

The **Progress** tab shows, per type: the share of titles compared and settled (5 matches or more),
matches per day or week, and who moved in the last 7 days.

The better ranked title of a match comes first, so a top 3 starts in the current order. Cards show
the value in the ranking and the Floppy rating; **Hide scores** in Settings removes both from the
match screens.

Tapping a title opens its page, the same one on every screen; a series page leads to its seasons.

To rank one title in particular, open its page, then **Rank**. It meets titles of similar
strength, one duel after the other, until its value holds still: at least 5 duels, at most 12.

Matches can be drawn from everything, or from your top 20 or 50 only. **Cup** is a knock-out
tournament of 16 titles drawn from that selection; its duels count like any other, and the bracket
stays on the device.

The **Profile** tab shows the titles your matches moved away from their Floppy rating, and your
favourite genres, makers and decades. Directors, game companies and board game designers are read
from Floppy's pages the first time you open it.

A series also takes on half of what its seasons win or lose in their own matches, the latest watched
season counting double. Its page shows that part.

A card says when you watched a title; its page adds a trailer search, the episodes of the watched
seasons and what you finished around the same time.

A series keeps its place when you complete a new season of it, but that place counts as unsure
again: it comes back in matches and can move a lot.

A title just shown, answered or skipped, waits 10 screens before coming back (fewer when there are
not enough titles). Titles never compared come first, then those with fewer than 5 matches, then the
rest. Within each group, matches start with what you finished recently and with what may still reach the top.
Opponents are of similar strength (within one Floppy point when possible) and, among those, the least
compared. The recency bonus halves every 180 days, and fades as a title plays. A title skipped twice
stops jumping the queue until the app is reopened.

Unrated titles are ranked from the start, among those you gave your median rating, but show no
value until their first match. A film added or re-rated in Floppy is picked
up at the next sync (app start, return to the app, or **Sync now**).

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: database migrations and Edge Functions on
the production Supabase project, then the app on <https://armaldio.github.io/MediaRank/>. Pull
requests only build and check. The local database is never read nor written.

### Once

1. Create a Supabase project. Note its reference (in the dashboard URL) and the database password.
2. Fill Doppler, project `mediarank`, config `prd` (the source of these values):

   | Secret | Where to find it |
   | --- | --- |
   | `SUPABASE_ACCESS_TOKEN` | <https://supabase.com/dashboard/account/tokens> |
   | `SUPABASE_PROJECT_REF` | `https://supabase.com/dashboard/project/<ref>` |
   | `SUPABASE_DB_PASSWORD` | chosen when the project was created |

   Then copy them, under the same names, to this repository's Actions secrets. Run it again whenever
   a value changes in Doppler:

   ```sh
   for k in SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF SUPABASE_DB_PASSWORD; do
     v=$(doppler secrets get "$k" -p mediarank -c prd --plain) &&
       printf %s "$v" | gh secret set "$k" -R Armaldio/MediaRank
   done
   ```

   Nothing else: the workflow reads the project URL and public key itself.
3. **Settings → Pages → Source**: *GitHub Actions* (a private repository needs a paid GitHub plan).
4. In Supabase, **Authentication**: turn new sign-ups off, then add your user (*Users → Add user*,
   auto-confirmed). Any account can make the `floppy` function call an address of its choice.
   The Site URL used in sign-in emails is left alone, unless the repository variable
   `SET_SITE_URL` is `true` (the token must then be allowed to write the Auth settings).
5. Merge, or run **Deploy** from the Actions tab. Sign in, then enter the Floppy URL and API token in
   **Settings**.

**The Floppy instance must be reachable from Supabase**: a public address. A LAN or Tailscale-only
address will not work. Optional server settings are listed in `supabase/functions/.env.example`.

### Moving duels from another server

Ratings are rebuilt from the Floppy notes and the duel history, so only the history has to move.
In the old app: **Settings → Export duels**. In the new one: **Settings → Import duels**. Importing
the same file twice adds nothing.

## Develop

```sh
pnpm install
pnpm exec supabase start
pnpm exec supabase functions serve --env-file supabase/functions/.env
pnpm dev
pnpm test && pnpm build
```
