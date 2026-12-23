# Sightline Zero: guidelines for Junie

## What this project is
A VALORANT scouting tool for coaches. It reads the official GRID match data from a local clone of
`cloud9esports/stl-hackathon-2026-grid-starter`, turns it into small per-series JSON files in `derived/`,
and shows opponent utility spots and Operator habits with sample sizes.

## Hard rules
- **Never commit or print GRID data.** `derived/`, `*.jsonl`, `*.zst` and the data repository are licensed for
  this hackathon only. Do not add them to git, do not paste their contents into files, tests or docs.
- Do not run `git commit`, `git push` or change git settings. Leave changes in the working tree for review.
- Test fixtures are hand-made and must say so in a comment. Never present fixture numbers as real results.
- Every number shown to a coach needs its sample size next to it ("x of y rounds").

## Layout
- `pipeline/extract.py`, `pipeline/build_index.py`: Python 3.14+, standard library only.
- `src/engine/scout.ts`: pure functions over rounds (filters, clustering, Operator profile).
- `src/engine/report.ts`: turns numbers into sentences, including the data-backed counters (`antiStratFindings`).
- `src/engine/antistrat.ts`: two-group comparisons and the luck check (`twoPropP`, `confidenceOf`).
- `src/engine/predictability.ts`: habits measured the same way for every team; `scripts/build-baselines.ts` writes the league values.
- `src/engine/matchprep.ts`: the one-page match prep.
- `src/engine/demo.ts`, `src/DemoApp.tsx`, `scripts/build-demo.ts`: the judge demo. It may hold aggregate results only:
  never add evidence rows, UTC times or per-round lists to it, and keep `looksAggregate()` passing.
- `src/App.tsx`, `src/components/`: React 19 + Tailwind 4 UI.
- `test/*.test.ts`: Node's built-in test runner with `--experimental-strip-types`.

## Before you finish
Run both and make sure they pass:
- `npm run test:unit`
- `npx tsc -b`

## Style
TypeScript strict, no `any`. Small pure functions in the engine, UI state in `App.tsx`.
Plain English in UI text: short sentences, no jargon.
