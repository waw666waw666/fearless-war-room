# AI Showcase — how AI was used to build Fearless War Room

> **Honesty note (read first).** This project was built with an AI coding
> assistant (Muse) driving design, implementation and tests. The
> `.idea/` and `.junie/` folders in this repository are **prepared project
> configuration** so the project opens cleanly in a JetBrains IDE with Junie
> guidelines in place. They are not, by themselves, proof of a JetBrains
> session. Before submitting, the author must do the real verification pass
> described in `JETBRAINS_EVIDENCE.md` — open the project in WebStorm or
> IntelliJ IDEA, run the tests from the IDE, do one genuine Junie-assisted
> review/refactor task, and update this file with what Junie actually did
> (prompts, diffs accepted/rejected, screenshots). Nothing in the section
> marked "to be completed" may be submitted as if it already happened.

## The workflow that actually happened

1. **Problem framing with AI.** The starting insight — Fearless Draft makes a
   Bo5 a single non-renewable budget (50 distinct picks, bans expiring every
   game) — was turned into a spec: series board, locking rule engine,
   explainable recommendations with future-cost pricing, Monte Carlo
   simulation, CSV import/export, synthetic data only, zero Riot assets.
2. **Core-first architecture.** The AI proposed splitting pure logic
   (`core.js`: locking, scoring, simulation, CSV) from the DOM UI (`app.js`)
   so the exact same code runs in the browser and under Node's test runner.
   That decision is what makes the locking rules and the 100,000-series
   simulation unit-testable instead of demo-only.
3. **AI found its own bugs through tests and measurement.** Three examples:
   - The synthetic pool initially produced a 62.5% series win rate — the demo
     had a baked-in favourite. Fix: balance each role's comfort means to 65
     for both teams.
   - Still 56%: the simulation let "us" pick first in every role, a
     structural edge. Fix: alternate first-pick order by role and side.
     Result: 50.3% (95% CI 50.0–50.6%) on the balanced pool — the model now
     starts honest.
   - A pool-depth formula undercounted how many distinct champions a full
     Bo5 consumes per role (5 instead of 10). Caught by writing the test
     expectation from the rules, not from the code.
4. **Explainability as a requirement, not a feature.** Every recommendation
   carries a reason chain (value now, future cost, ban expiry). The AI was
   instructed that an unexplained ranking anywhere in the UI is a defect.
5. **Verification.** 11 unit tests (`node --test`), including a timed
   100,000-series simulation (~1.1 s) and seeded-reproducibility checks, plus
   a three-round self-review recorded in `CHECKS.md`.

## What AI did not do

- No real match data was scraped or invented-as-real; the bundled pool is
  labelled synthetic in the UI, README and methodology.
- No Riot artwork, champion names or trademarks are used anywhere.
- No submission, repository push, or video upload was performed by the AI.

## To be completed in a real JetBrains session (before submission)

- [ ] Open the project in WebStorm / IntelliJ IDEA; let the IDE generate or
      update `.idea/`; commit the result.
- [ ] Run `tests/core.test.js` from the IDE test runner; screenshot.
- [ ] Give Junie one real task against `.junie/guidelines.md` (suggested:
      "Review core.js recommend() for edge cases when a role pool runs dry
      in game 5; propose a patch and a test"). Record the prompt, what Junie
      produced, what was accepted, changed or rejected, and why.
- [ ] Replace this checklist with that record and link it from the Devpost
      submission as the Best AI-Powered Workflow Story entry.
