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
| Patch filter (selected patch and newer) | [task-02](docs/junie/task-02-patch-filter.md) | [transcript](docs/junie/task-02-transcript.md) | "Patch filter: selected patch and newer (written by Junie)" |
| Agent filter (rounds with every selected agent) | [task-03](docs/junie/task-03-agent-filter.md) | [transcript](docs/junie/task-03-transcript.md) | "Agent filter: rounds with every selected agent (written by Junie)" |

All three tasks ran in one Junie session, `session-261223-123004-69u8` (JetBrains AI; main model GPT-6.2 Astra), on
23 December 2026: task 01 took about 50 minutes, tasks 02 and 03 about 9 and 8 minutes. In each, Junie read the brief and
the guidelines, made the change, ran `npm run test:unit` and `npx tsc -b`, and checked that `derived/` had no changes.

Review found one bug, in task 02. Junie built "this patch and newer" from the patches the scouted team had played, so match
prep dropped Cloud9 maps on a newer patch the opponent never played. The fix is a separate commit,
`Review fix: "and newer" counts every patch in the index`, with a test for that case.

## Four real moments

Everything below can be checked in the briefs, the transcripts and the git history linked above.

**1. The brief format that worked.** Each brief has four parts: why a coach wants it, what to build (file, function
name and signature), which tests to add on hand-made fixtures, and "done when" (`npm run test:unit` and `npx tsc -b`
pass, nothing under `derived/` changes). Task 03 is 27 lines. Junie finished it in about 8 minutes, and review found
nothing to fix.

**2. Things Junie got right that the brief did not ask for.**
- Task 02: the brief never mentioned match prep. Junie found that match prep loads its own rounds and applied the patch
  cutoff to both teams there too, so the one-page prep and the scouting tabs count the same games.
- Task 03: Junie counted the agent chips before the agent filter is applied, so picking Viper does not make the other
  chips vanish. It also added a test that an agent played by the *other* team cannot satisfy the filter.
- In tasks 01 and 02 it saw that `tsc` had rewritten `tsconfig.tsbuildinfo` and restored it, so the change held only the feature.

**3. The bug review caught, and why it was partly our fault.** The task 02 brief told Junie to list "the patches the
team played" and to filter on "the selected patch and every newer one". Junie did exactly that. The problem showed up
only in the running app: match prep for Cloud9 vs NRG on "11.00 and newer" lost Cloud9 maps played on a patch NRG never
played. The fix (`gamesFromPatch`) compares against every patch in the index, with a test for the case. Lesson for the
next brief: say which list "newer" is measured against.

**4. What we rejected, and why.**
- Version 1's hand-written `GRID_SAMPLE` matches. A scouting tool on made-up rounds cannot show a coach anything true,
  so version 2 reads only the official GRID files.
- An old line in this file saying Junie built version 1. There was no record of it, so it was removed.
- Answering "used extensively" for Junie on the submission form. Junie did three tasks and Claude Code wrote most of
  the code, so the answer is "Yes, briefly".
- Hosting `derived/` for the live demo. The GRID license does not allow it. The hosted demo holds aggregate results
  only, and `test/demo.test.ts` fails the build if a per-round row or a UTC timestamp gets into it.

## What did not work

The Junie command-line tool was not signed in on this machine, so every Junie task ran in the WebStorm panel, typed in
by hand. JetBrains Air was not used.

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
