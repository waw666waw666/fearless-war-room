# Devpost submission copy — Fearless War Room

Category: **League of Legends — Macro Scouting & Draft Management**
Placeholders to replace before submitting: `[REPO_URL]`, `[DEMO_URL]`,
`[VIDEO_URL]`. Deadline: 2027-01-12 11:00 Pacific (2027-01-13 03:00 Beijing).

---

## Project name

Fearless War Room

## Tagline (one line)

Plan a whole Fearless Draft Bo5 as one budget: picks lock for the series,
bans expire every game — so price every pick by what it costs in game 5.

## Inspiration

Fearless Draft changed what a draft *is*. In a Bo5, every champion picked by
either team is locked for the rest of the series, while bans reset each
game. By game 5, 40 champions are gone and both teams are drafting from the
bottom of their pools. Yet draft tools still plan one game at a time, as if
game 1's perfect pick were free. It isn't: it's spending from a
non-renewable budget. Fearless War Room is built around that single insight —
the series is the unit of planning, not the game.

## What it does

- **Full Bo3/Bo5 series board** with the standard 20-action draft order,
  configurable sides, and the exact Fearless rules enforced: picks lock
  across the series for both teams, bans are released after each game. The
  champion pool always shows *why* something is unavailable
  (Fearless-locked, banned this game only, or role filled).
- **Explainable recommendations**: the top 5 legal moves for the current
  turn, each with a reason chain — comfort and strength now, the future cost
  of spending a scarce champion early, thin-pool warnings, and the honest
  note that a ban only buys one game. No unexplained rankings.
- **Pool-depth budget**: remaining depth and average comfort per role, so a
  coach sees a role turning critical in game 3 instead of discovering it in
  game 5.
- **Monte Carlo series simulation**: 100,000 simulated series by default
  (adjustable to 500,000), seeded and reproducible, respecting current
  score, locked champions and alternating sides. It reports series win
  probability with a 95% confidence interval, the full scoreline
  distribution, average series length, and "key forks" — the champions whose
  presence in our picks most separates wins from losses.
- **Bring your own scouting data**: CSV import with whole-file validation and
  line-by-line errors, plus CSV/JSON export of the pool, series plan and
  simulation report. Adjustable model weights (comfort, strength, future
  cost, side edge) recompute everything from one shared core.

## How we built it

A zero-dependency static web app. All rules and modelling live in a pure
`core.js` (locking engine, scoring, recommendations, Monte Carlo, CSV) that
runs identically in the browser and under Node's test runner; `app.js` is
only UI and state. The project is set up for JetBrains tooling — `.idea/`
project configuration and `.junie/guidelines.md` with the project's
architecture and data-honesty rules — and `AI_SHOWCASE.md` documents the
AI-assisted workflow, including the bugs measurement caught (a synthetic pool
with a baked-in favourite, a structural first-pick edge in the simulator)
and how they were fixed. [Update this paragraph with the real JetBrains
session record before submitting — see JETBRAINS_EVIDENCE.md.]

## Challenges we ran into

Making the demo honest. The first synthetic pool quietly favoured one team
(62.5% series win rate); balancing comfort means still left 56% because the
simulator let "us" pick first in every role. Fixing both brought the
balanced pool to 50.3% — a planning tool that starts rigged teaches coaches
to distrust it. We also had to decide what *not* to model: no synergy matrix,
no flex picks, no black-box predictor, and those limits are stated in the
methodology instead of hidden.

## Accomplishments we're proud of

- A series-level planning model where every number traces to a published
  formula (`METHODOLOGY.md`) — a coach can argue with it in a 30-second pick
  window.
- 100,000-series Monte Carlo in ~1.1 seconds, seeded for reproducibility,
  with confidence intervals instead of fake precision.
- 11 unit tests covering the locking rules, recommendation legality,
  simulation reproducibility and CSV rejection of malformed files.
- Complete data honesty: the bundled pool is synthetic codenames, clearly
  labelled; no Riot artwork, names or trademarks anywhere; real data only
  enters through the user's own CSV.

## What we learned

Fearless Draft is a resource-allocation problem wearing a draft's clothes.
Once you price future cost explicitly, "best pick now" and "best pick for
the series" visibly diverge — and that divergence is exactly the coaching
decision worth supporting.

## What's next

Flex-role champions, a synergy/counter matrix coaches can edit, target-ban
planning against a specific player's pool, and side-selection strategy for
games 4–5. The core is deliberately dependency-free so each of these is an
addition to `core.js`, not a rewrite.

## Built with

JavaScript (zero dependencies), HTML, CSS, Node's built-in test runner,
JetBrains IDE project setup (`.idea/`), Junie guidelines (`.junie/`).
[Confirm/adjust after the real JetBrains session.]

## Links

- Repository: [REPO_URL]
- Live demo: [DEMO_URL]
- Video (<3 min): [VIDEO_URL]
- AI workflow story: [REPO_URL]/blob/main/AI_SHOWCASE.md
