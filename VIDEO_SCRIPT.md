# Demo video script — Fearless War Room (<3 minutes)

Format: screen recording of the live demo, English voiceover, captions on.
Target 2:40. Record at 1080p, browser zoom ~110%, synthetic pool loaded,
series reset before starting. Numbers below are from the real app
(100,000 simulations, seed 42 → 50.3%, CI 50.0–50.6%); re-check on screen
while recording and read what is actually shown.

| Time | On screen | Voiceover |
| --- | --- | --- |
| 0:00–0:15 | Title / top of page, synthetic-data banner visible | "In Fearless Draft, every champion picked by either team is locked for the whole series — but bans reset every game. By game five of a Bo5, forty champions are gone. Fearless War Room plans the series as one budget, not five separate drafts." |
| 0:15–0:35 | Point at banner, then pool | "The bundled champions are synthetic codenames with invented numbers — no real data, no game artwork. Coaches import their own scouting CSV; I'll show that at the end." |
| 0:35–1:05 | Auto-draft game 1; hover recommendations panel | "Recommendations are explainable. Each pick shows comfort and strength now, plus the future cost of spending a scarce champion early. And it tells you the truth about bans: a ban only buys one game, because bans don't carry over." |
| 1:05–1:30 | Record game 1 win; show pool states and history | "Record the result and the rules bite: all ten picks are now Fearless-locked for both teams, while the bans come back. The pool always shows exactly why a champion is unavailable." |
| 1:30–1:55 | Pool-depth budget panel; auto-draft + record games 2–3 quickly | "The pool-depth budget tracks what's left per role. A full Bo5 consumes ten distinct picks per role — this panel warns you a role is turning thin in game three, not game five." |
| 1:55–2:25 | Run simulation (100,000, seed 42); scoreline bars, key forks | "The Monte Carlo simulator plays out the rest of the series one hundred thousand times, respecting the score and every locked champion. You get a win probability with a confidence interval, the full scoreline distribution, and the key forks — champions whose presence most separates wins from losses. Same seed, same result: reproducible, arguable, honest." |
| 2:25–2:40 | Import CSV (show rejection of a bad file briefly, or export plan) | "Import your own ratings, export the series plan. Invalid files are rejected whole with line-by-line errors — never half-imported." |
| 2:40–2:50 | Back to top; scoreboard | "Fearless War Room: price every pick by what it costs in game five. Link and source in the description." |

## Recording checklist

- [ ] Fresh reset, Bo5, we are Blue in game 1.
- [ ] Simulation iterations left at 100,000, seed 42; let the timing line show.
- [ ] Do not claim real-data accuracy; keep the synthetic-data line in.
- [ ] Public YouTube upload, title: "Fearless War Room — Bo5 Fearless Draft Series Planner".
- [ ] Put demo + repository links in the video description.
