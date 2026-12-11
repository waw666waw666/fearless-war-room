# JetBrains tool evidence — status and required verification

The hackathon requires building with at least one JetBrains tool (IDE, Air,
or Junie) and suggests committing `.idea/` / `.junie/` / `.air/` folders as
evidence. Stage One is a pass/fail check that a JetBrains tool was reasonably
used. This file states exactly what exists and what still must happen, so the
submission never overclaims.

## What is in this repository now

- `.idea/modules.xml`, `.idea/misc.xml`, `.idea/fearless-war-room.iml`,
  `.idea/.gitignore` — standard WebStorm/IntelliJ project configuration for a
  static web module with `tests/` marked as test sources. Prepared so the
  project opens without setup friction.
- `.junie/guidelines.md` — project guidelines for Junie: architecture rules
  (pure core, no DOM in `core.js`), data-honesty rules (synthetic pool, no
  Riot assets), testing requirements, and style constraints. Written so a
  Junie session works inside the project's real constraints.

## What this does NOT prove

These files were prepared during an AI-assisted build outside a JetBrains
IDE. Configuration files alone are weak evidence and must not be presented as
proof of JetBrains usage.

## Required real verification pass (author, before submission)

1. Open this folder in **WebStorm** (or IntelliJ IDEA Ultimate). Let the IDE
   index the project and update `.idea/`; commit whatever it generates.
2. Run the test suite from the IDE (`tests/core.test.js`, Node test runner).
   Keep a screenshot of the green run.
3. Run one genuine **Junie** task (see the suggested prompt in
   `AI_SHOWCASE.md`). Keep the prompt and the resulting diff; commit any
   accepted change as its own commit so the history shows it.
4. Update `AI_SHOWCASE.md` with the real session record and remove its
   checklist. Update this file with IDE name/version and date.
5. Only then submit. If the JetBrains pass cannot be done, do not claim the
   AI-workflow special prize and reconsider eligibility before submitting.

Estimated time: 20–40 minutes, most of it the Junie task review.
