# Tools used to build Sightline Zero

This file says which tools did what, and only what we can show.

## JetBrains WebStorm 2026.3

- The project is a WebStorm project. `.idea/` is committed as evidence, including two shared run configurations:
  `Dev_Server` (Vite dev server) and `Unit_Tests` (the engine tests with `node --test`).
- Used to open, run and check the app and its tests.

## AI coding agents

- **Claude Code (Anthropic)** wrote most of version 2: the GRID pipeline (`pipeline/`), the scouting engine
  (`src/engine/scout.ts`, `src/engine/report.ts`), the app and the tests, working from the official data repository's
  README and AGENTS.md.
- **Junie and JetBrains Air** were not used for version 2 so far. Earlier drafts of this file said Junie built version 1;
  we have no record of that, so the claim was removed.

## What changed from version 1

Version 1 (8 December) ran on hand-written sample matches labelled `GRID_SAMPLE`, not on GRID data. Version 2 throws
that out and reads the official GRID files: 319 series (VCT Americas 2025, Masters Toronto, Game Changers NA 2025-2026),
with the ability supplement for precise cast positions. Every number in the app now comes from counted rounds.
