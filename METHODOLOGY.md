# Methodology — how Fearless War Room models a series

Short version: a transparent, deterministic scoring model plus Monte Carlo
sampling. No black-box predictor, no scraped data, no claimed accuracy
against real matches. Every number in the UI can be traced to a formula here.

## The problem being modelled

Fearless Draft turns a Bo5 into a resource-allocation problem:

- A champion picked by **either** team in any game is unavailable for the
  rest of the series. A full Bo5 consumes 50 distinct picks; per role, 10
  distinct champions (one per team per game).
- **Bans do not carry over.** A ban buys exactly one game of denial.
- Therefore the real draft question is never "what is our best pick now?" but
  "what does spending this champion now cost us in games 3–5, and is denying
  theirs worth a ban that expires tonight?"

## Inputs

Each champion has: `role` (Top/Jungle/Mid/Bot/Support), `strength`,
`our_comfort`, `opp_comfort`, `early`, `scaling` — all 0–100, supplied by the
coach's own scouting CSV or by the bundled synthetic pool (invented codenames,
invented numbers, comfort means balanced to 65 per role per team so the demo
starts near 50/50).

## Scoring

Pick value for a team (weights adjustable in the UI, defaults shown):

```
score = 0.55 * comfort + 0.45 * strength + 0.08 * early + 0.08 * scaling
```

Game win probability is a logistic function of the average pick-score
difference plus a small blue-side edge (default 0.06 in logit units):

```
p(win) = logistic( (avgOurScore - avgOppScore) / 9 + sideEdge )
```

The divisor 9 is a calibration choice, not a fitted parameter: a 9-point
average comfort/strength edge across five picks is treated as roughly a
73/27 game. Coaches who disagree can change the weights; the tool's job is to
make the trade-off explicit, not to be an oracle.

## Recommendations and future cost

For a pick, the recommender scores value-now **minus future cost**:

- Scarcity = how much better this champion is than the best remaining
  replacement in the same role (normalised, capped).
- Future cost = `futureCostWeight * scarcity * gamesRemainingAfterThis * 6`.

So spending your only high-comfort Mid in game 1 is priced against the four
games that must live without it; in a deciding game 5 the future cost is
zero and the tool says "spend freely". For a ban, the score is the opponent's
threat value, discounted when games remain, with the explicit reason that
the ban expires after this game. Every recommendation ships its reason chain;
there is no unexplained ranking anywhere in the UI.

## Monte Carlo series simulation

Default 100,000 iterations (1,000–500,000 adjustable), seeded PRNG
(mulberry32) so any result is exactly reproducible from its seed. Each
simulated game:

1. Each team bans 3 highest-threat available champions (bans reset next game).
2. Each team picks one champion per role, sampling among its top-4 available
   by score with exponentially decaying weights — good teams usually take
   strong picks, but not deterministically. First-pick order alternates by
   role and side so neither team gets a structural edge.
3. Picks lock for later simulated games (Fearless). The game winner is drawn
   from the logistic win probability above. Sides alternate per game.
4. If the current game's draft is already complete, its computed win
   probability is used for game 1 of the simulation instead of re-drafting it.

Outputs: series win probability with a normal-approximation 95% confidence
interval, the full scoreline distribution, average series length, and "key
forks" — champions whose frequency in our picks differs most between
simulated series wins and losses. Key forks are correlations inside the
model, labelled as planning signals, not causal proof.

Performance: 100,000 series simulate in about 1.1 s in Node on a modest VM
(measured in the test suite), so the default runs interactively in a browser.

## Simplifications and limits (stated, not hidden)

- **One role per champion.** Real flex picks are not modelled; a pick fills
  exactly one role slot. Imported data should list a champion under its
  primary role.
- **No synergy/counter matrix.** Team composition interactions (engage,
  peel, lane matchups) are outside the model; comfort and strength are the
  coach's summary judgements.
- **Bans in simulation are greedy** (highest threat), not strategic
  target-banning of a specific player's pool beyond comfort scores.
- **No real match data.** The bundled pool is synthetic; the model is not
  validated against professional results and does not claim to predict them.
  Its value is series-level budget planning with the coach's own ratings.
- Win probability is a planning range with a confidence interval, never a
  single-point prophecy.

## Why not a black-box predictor?

Last year's winning draft tools leaned on AI prediction. A coach cannot
argue with a black box in a 30-second pick window, and a prediction trained
on one game's draft ignores the defining feature of Fearless: the next four
games. A transparent budget model with reproducible simulation is the
deliberate design choice — every assumption above is visible, adjustable,
and falsifiable by the person using it.
