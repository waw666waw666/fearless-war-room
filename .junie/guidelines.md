# Junie guidelines — Fearless War Room

## Architecture rules (do not break)
- `core.js` is pure logic: no DOM, no `window`/`document`, no network.
  It must keep working in both the browser (`window.FearlessCore`) and
  Node (`module.exports`) so tests exercise the exact shipped code.
- `app.js` owns all DOM and state. New model behaviour goes in `core.js`
  with a test; new presentation goes in `app.js`/`styles.css`.
- Zero dependencies. No build step, no CDN, no external fonts or images.
  The demo must work by opening `index.html` offline.

## Domain rules (Fearless Draft)
- Picks by either team lock for the whole series; bans never carry over.
  `lockedIds` / `unavailableIds` in `core.js` are the single source of truth.
- Draft order is the 20-action `DRAFT_ORDER` constant; do not inline copies.
- A pick fills exactly one role slot (Top/Jungle/Mid/Bot/Support).

## Data honesty (non-negotiable)
- Bundled champions are synthetic codenames with invented numbers. Never add
  real champion names, player/team data, or game artwork/trademarks.
- Real names may only enter through a user-imported CSV.
- Simulation output must keep its confidence interval and seed; never present
  a single-point prediction as fact.

## Testing
- Run `node --test "tests/*.test.js"` before and after any change.
- Any change to locking, scoring, simulation or CSV needs a test that would
  fail without the change. Seeded simulation results must stay reproducible.

## Style
- Plain ES6-compatible JavaScript, no transpiler-only syntax in shipped files.
- Comments explain why (rules, calibration choices), not what the line does.
- UI text: plain English a coach can argue with; every recommendation must
  carry its reason chain.
