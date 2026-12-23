# Junie task 01: pistol-round filter and CSV export

Read `.junie/guidelines.md` first.

## 1. Pistol rounds filter
Coaches scout pistol rounds on their own, because setups there are different.

- In `src/engine/scout.ts`, add an optional `rounds?: number[]` field to `RoundFilter`. When it is set,
  `collectRounds` keeps only rounds whose `round.n` is in that list.
- Export a constant `PISTOL_ROUNDS = [1, 13]` (rounds 1 and 13 are the pistol rounds in regulation).
- In `src/App.tsx`, next to the "Full buys only" checkbox, add a "Pistol rounds only" checkbox.
  Pistol rounds and full buys cannot both be on: turning one on turns the other off.
- The sample line must say ", pistol rounds only" when the filter is on, like it does for full buys.
- Clear the selected spot when the filter changes, like the other filters.
- Add a test in `test/scout.test.ts` that uses the existing fixture and checks that `rounds: [1]`
  returns only round 1.

## 2. Export the evidence table as CSV
- In `src/components/Evidence.tsx`, add an "Export CSV" button to the table header.
- Columns: date, opponent, map, round, side, round clock, player, UTC time, result.
- Put the CSV building in a pure function `evidenceToCsv(...)` (quote fields that contain commas or quotes)
  and add a unit test for it, including a field with a comma.
- The file name is `sightline-<team>-<map>.csv` in lower case with spaces replaced by dashes.

## Done when
`npm run test:unit` and `npx tsc -b` both pass, and nothing under `derived/` is touched.
