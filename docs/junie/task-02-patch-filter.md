# Junie task 02: patch filter

Read `.junie/guidelines.md` first.

## Why
The category brief asks for filters by patch. Agent and map balance changes between patches, so a
coach preparing for a match often wants only the recent patches.

## What to build
- The patch of each game is in the index: `DataIndex.series[].games[].patch` (for example `"12.07"`; it can be `null`).
  The per-series files do not carry it, so the filter works on game ids.
- In `src/engine/scout.ts`, add an optional `games?: Set<string>` field to `RoundFilter`. When it is set,
  `collectRounds` keeps only rounds from games whose id is in the set.
- Add a pure function `gamesOnPatches(index: DataIndex, patches: string[]): Set<string>` in a new file
  `src/engine/patches.ts`, plus `patchesOf(index: DataIndex, teamId: string): { patch: string; games: number }[]`
  listing the patches the team played, newest first (compare major and minor as numbers, so `"12.11"` is newer than `"12.9"`).
- In `src/App.tsx`, add a "Patch" field next to "Period": a select with "All patches" and every patch from `patchesOf`
  with its game count, for example `12.07 (5 maps)`. The choice is the selected patch and every newer one
  ("12.07 and newer"). Reset it to "All patches" when the scout team changes.
- The sample line must say `, patch 12.07 and newer` when the filter is on.
- Clear the selected spot when the filter changes, like the other filters.

## Tests
In `test/scout.test.ts` (hand-made fixture only):
- `collectRounds` with `games: new Set(['g1'])` keeps only rounds of game `g1`.
- `patchesOf` sorts `12.11` before `12.9` and skips `null` patches.

## Done when
`npm run test:unit` and `npx tsc -b` both pass, and nothing under `derived/` is touched.
