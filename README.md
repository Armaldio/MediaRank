# MovieRank

Rank the films of your [Floppy](https://github.com/dannyvfilms/Floppy) library through duels and top 3s.
Installable PWA, built for phones. Vue 3, TypeScript, Vite, Pinia, Supabase.

## How ratings work

Ratings use [OpenSkill](https://github.com/philihp/openskill.js) and are never stored: each device
rebuilds them from the Floppy ratings and the match history.

| Film                  | Initial `mu`                       | Initial `sigma` |
| --------------------- | ---------------------------------- | --------------- |
| Rated `s` out of 10   | `25 + (s − 5) × 2.5`               | `25/6`          |
| Unrated               | the value for your median rating   | `25/3`          |

A duel is a two-player match, which can also end in a tie. In a top 3 you drag the three films into order, then validate: it is
rated as a single three-player match (Plackett-Luce, the OpenSkill default).

Films, series (anime included), seasons, games, board games and books (manga and comics included)
each have their own ranking. Single episodes and the watchlist are left out, as are unrated series and seasons with no episode
watched.

The **Progress** tab shows, per type: the share of titles compared and settled (5 matches or more),
matches per day or week, and who moved in the last 7 days.

The better ranked title of a match comes first, so a top 3 starts in the current order. Cards show
the value in the ranking and the Floppy rating; **Hide scores** in Settings removes both from the
match screens.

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

Matches start with what you finished recently and with what may still reach the top; opponents are
of similar strength. The recency bonus halves every 180 days, and fades as a title plays.

Unrated titles are ranked from the start, among those you gave your median rating. A film added or re-rated in Floppy is picked
up at the next sync (app start, return to the app, or **Sync now**).

## Deploy

Floppy sends no CORS headers, so the browser goes through the `floppy` Edge Function.
**The Floppy instance must be reachable from where that function runs**: a public address
(reverse proxy, tunnel) for hosted Supabase. A LAN or Tailscale-only address will not work there.

```sh
supabase link --project-ref <ref>
supabase db push
supabase functions deploy floppy
```

Build the front-end with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`), then
enter your Floppy URL and API token in **Settings**. Then disable new sign-ups in Supabase: any account
can make the function call an address of its choice. Optional server settings are listed in
`supabase/functions/.env.example`.

### GitHub Pages

The app is published to <https://armaldio.github.io/MediaRank/> by `.github/workflows/pages.yml` on
every push to `main`. Once, in the repository settings:

1. **Pages → Source**: *GitHub Actions* (a private repository needs a paid GitHub plan).
2. **Secrets and variables → Actions → Variables**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   Both are public values; never put the `service_role` or a secret key there.
3. In Supabase, **Authentication → URL Configuration**: set the Pages address as *Site URL*.

## Develop

```sh
pnpm install
pnpm exec supabase start
pnpm exec supabase functions serve --env-file supabase/functions/.env
pnpm dev
pnpm test && pnpm build
```
