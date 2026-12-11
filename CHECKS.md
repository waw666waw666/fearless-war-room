# Three-round self-check record (2026-12-11)

## Round 1 — functional

- `node --test "tests/*.test.js"`: **11/11 pass**. Covers synthetic pool
  balance, draft order (20 actions / 10 bans / 5 picks per side), Fearless
  locking (picks lock for both teams, bans released), pool depth,
  recommendation legality + explanation content + future-cost behaviour,
  win-probability monotonicity, Monte Carlo, CSV round-trip and rejection.
- Monte Carlo: **100,000 series in ~1,073 ms** (Node, this VM), balanced-pool
  win probability **50.3%** (95% CI 50.0–50.6%), avg 4.12 games; same seed
  reproduces exactly; 2–0-up state correctly >80%.
- Full Bo5 driven end-to-end through the same core calls the UI makes:
  5 games × 20 actions, cumulative locked 10→20→30→40→**50**, remaining pool
  exactly **2 per role**, all 10 game-5 bans released (not locked).
- `node --check` clean on `core.js` and `app.js`; all 40 `$('id')` lookups in
  `app.js` exist in `index.html` (0 missing).
- Local static server: `index.html`, `styles.css`, `core.js`, `app.js`,
  `data/synthetic-champions.csv` all HTTP 200.
- Bugs found and fixed during build: synthetic pool baked-in favourite
  (62.5% → balanced), simulator first-pick structural edge (56% → 50.3%),
  pool-depth need undercount (5 → 10 per role for Bo5).

## Round 2 — judge's view (Stage One + five dimensions)

- Theme fit is in the first screen and first submission paragraph: LoL macro
  scouting & draft management, Fearless series planning.
- JetBrains evidence: `.idea/` + `.junie/guidelines.md` present, but honestly
  labelled as prepared configuration in `JETBRAINS_EVIDENCE.md` /
  `AI_SHOWCASE.md`. **Stage One risk remains until the author does the real
  IDE + Junie session** — this is the single biggest submission risk and is
  flagged, not papered over.
- Technical depth beyond a draft board: locking rule engine with tests,
  future-cost pricing, seeded 100k Monte Carlo with CI and key forks, CSV
  validation. Design: single-page war-room, state always explained.
  Impact: series-level planning gap. Idea: budget framing vs last year's
  prediction tools. Presentation: README, methodology, video script ready.

## Round 3 — overall / IP / submission readiness

- Zero external URLs in shipped code (no CDN, fonts, images, network calls);
  works offline from `index.html`.
- No Riot artwork, champion names or trademarks; "Riot" appears only in
  non-affiliation disclaimers. Bundled data labelled synthetic in UI banner,
  README and methodology. No GRID data.
- MIT `LICENSE` present. English submission copy (`SUBMISSION.md`) and
  <3-minute video script (`VIDEO_SCRIPT.md`) complete except placeholders:
  `[REPO_URL]` ×3, `[DEMO_URL]` ×2, `[VIDEO_URL]` ×2.
- Not done here (parent-session steps): real JetBrains IDE/Junie pass,
  GitHub repository creation + push, demo hosting, video recording/upload,
  Devpost submission. Deadline 2027-01-13 03:00 Beijing.
