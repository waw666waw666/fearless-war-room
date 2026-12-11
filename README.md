# Fearless War Room

**Plan a whole Fearless Draft series as one budget — before game 1 starts.**

In Fearless Draft, every champion picked by either team is locked for the rest
of the series, while bans reset every game. By game 5 of a Bo5, 40 champions
are gone. Most draft tools plan one game; Fearless War Room plans the series:
it prices every pick by what it costs you in games 3, 4 and 5, simulates the
remaining series 100,000 times, and explains every recommendation in plain
language a coach can argue with.

Category: League of Legends — Macro Scouting & Draft Management
(Cloud9 × JetBrains: Sky's The Limit Hackathon 2026).

## Play it

Open `index.html` in any modern browser — no build step, no server, no
account, no network calls. Or serve the folder statically:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## What it does

- **Full Bo3/Bo5 series board** — standard 20-action draft order per game,
  configurable first-game side, sides alternate each game. Picks lock across
  the series for both teams (Fearless); bans are released after each game.
  The pool shows exactly why a champion is unavailable: 🔒 Fearless-locked,
  🚫 banned this game only, or role already filled.
- **Explainable recommendations** — top 5 legal moves for the current turn,
  each with a reason chain: comfort/strength now, the future cost of spending
  a scarce champion early, pool thinness warnings, and the honest note that a
  ban only buys one game because bans do not carry over.
- **Pool-depth budget** — remaining depth and average comfort per role, with
  thin-pool warnings before game 5 surprises you.
- **Monte Carlo series simulation** — default **100,000 simulated series**
  (adjustable 1,000–500,000), seeded and reproducible. Reports series win
  probability with a 95% confidence interval, full scoreline distribution,
  average series length, and "key forks": champions whose presence in our
  picks most separates series wins from losses.
- **Your own data** — import a scouting CSV
  (`name,role,strength,our_comfort,opp_comfort,early,scaling`), export the
  champion pool, the series plan, or a full JSON report. Invalid CSVs are
  rejected whole with line-by-line errors; the current pool is never
  half-replaced.
- **Adjustable model weights** — comfort, strength, future cost, blue-side
  edge. Move a slider and recommendations, win probability and simulation all
  recompute from the same core.

## Data honesty

The bundled 60 champions are **synthetic codenames with invented numbers** —
not real champions, players, teams or match data. The pool is deliberately
balanced (each role's comfort means are shifted to 65 for both teams) so the
demo starts near 50/50 instead of baking in a favourite. No GRID data is
used. The project contains **no Riot artwork, champion names, logos or other
trademarks**; real names only ever enter through a CSV the user imports.
`data/synthetic-champions.csv` is the bundled pool in importable form.

## Architecture

| File | Role |
| --- | --- |
| `core.js` | Pure rules + model: locking, recommendations, Monte Carlo, CSV. No DOM. Runs identically in browser and Node. |
| `app.js` | Browser UI and state. |
| `index.html`, `styles.css` | Static page. Zero dependencies, zero network calls. |
| `tests/core.test.js` | 11 unit tests (Node's built-in runner). |
| `METHODOLOGY.md` | Model assumptions, formulas, limits. |
| `AI_SHOWCASE.md` | AI-assisted workflow story (see honesty note inside). |
| `JETBRAINS_EVIDENCE.md` | What the `.idea/` and `.junie/` folders are, and the real-IDE verification step still required. |
| `SUBMISSION.md` | English Devpost submission copy. |
| `VIDEO_SCRIPT.md` | <3-minute demo video script with timestamps. |

## Tests

```sh
node --test "tests/*.test.js"
```

Covers Fearless locking (picks lock, bans release), draft order, pool depth,
recommendation legality and explanation content, win-probability monotonicity,
100,000-series Monte Carlo with seeded reproducibility, score/lock awareness,
and CSV round-trip + rejection of malformed files.

## License

MIT — see `LICENSE`.

Independent fan-made tool. Not affiliated with or endorsed by Riot Games,
Cloud9, or JetBrains.
