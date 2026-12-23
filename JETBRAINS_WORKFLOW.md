# Tools used to build Sightline Zero

This file says which tools did what, and only what we can show.

## JetBrains WebStorm 2026.3

- The project is a WebStorm project. `.idea/` is committed, including two shared run configurations:
  `Dev_Server` (Vite dev server) and `Unit_Tests` (the engine tests with `node --test`).

## Junie (in WebStorm, through JetBrains AI)

Junie works from written briefs, and a second agent reviews its work before anything is committed.

1. **Project rules for Junie:** [`.junie/guidelines.md`](.junie/guidelines.md). Never touch or print the GRID data,
   never commit, hand-made fixtures only, every number needs its sample size, tests and `tsc` must pass.
2. **A brief per task:** [`docs/junie/`](docs/junie/). Each brief says what to build, where, and when it is done.
3. **Junie does the task in WebStorm.** Its full session transcript is committed next to the brief.
4. **Review, then commit.** Claude Code reruns the tests, the type check and the build, confirms `derived/` is untouched,
   checks the feature in the running app, and commits with the Junie session id in the message.

| Task | Brief | Junie transcript | Commit |
|---|---|---|---|
| Pistol-round filter, evidence CSV export | [task-01](docs/junie/task-01-pistol-and-csv.md) | [transcript](docs/junie/task-01-transcript.md) | "Pistol-round filter and evidence CSV export (written by Junie)" |

Task 01 ran in Junie session `session-261223-123004-69u8` (model GPT-6.2 Astra, JetBrains AI). Junie read the brief and the
guidelines, made the change, ran `npm run test:unit` and `npx tsc -b`, and checked that `derived/` had no changes.

## Claude Code (Anthropic)

Wrote most of version 2: the GRID pipeline (`pipeline/`), the scouting engine (`src/engine/scout.ts`,
`src/engine/report.ts`), the app and the tests, working from the official data repository's README and AGENTS.md.
It also writes the Junie briefs and reviews Junie's changes.

## What we no longer claim

Earlier drafts of this file said Junie built version 1. There is no record of that, so the claim was removed.

## What changed from version 1

Version 1 (8 December) ran on hand-written sample matches labelled `GRID_SAMPLE`, not on GRID data. Version 2 throws
that out and reads the official GRID files: 319 series (VCT Americas 2025, Masters Toronto, Game Changers NA 2025-2026),
with the ability supplement for precise cast positions. Every number in the app now comes from counted rounds.
