# Sightline Zero

**Opponent utility and Operator scouting for VALORANT coaches, built on the official GRID match data.**

Pick Cloud9's next opponent and get a one-page match prep in under a second: where they put their placeable utility, who holds the Operator and when it fights, where their results have actually broken down, which of their habits are more predictable than the league's, and which of Cloud9's own habits they can read the same way. Every number carries its sample size, every comparison says how likely it is to be luck, and the rounds behind each finding open with the UTC moment, so a coach checks the VOD instead of scrubbing through it.

Built for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**, Category 1 (VALORANT / Game Changers: Tactical Scouting, Utility Placement & Operator Profiler).

**Live judge demo:** https://rizkyrakhman23.github.io/sightline-zero/ (aggregate results only, see below). **Demo video (2:39):** https://youtu.be/bqD-fJ2y9pM. Every screen in the video is the full app running on a local copy of the GRID data.

## What a coach gets

### Match prep, in one click

The first screen. Pick the opponent; Sightline Zero takes their three most played maps and, for each one, lays out their defensive setups and Operator, **how to beat them** on both sides, **their predictable habits**, **Cloud9's habits they can read**, and the five most recent rounds to watch before the match. It copies as Markdown and prints on one page. On a 4-thread laptop it builds from 516 NRG rounds in 0.2 s.

### How to beat them: counters measured on the opponent's own rounds

A tendency is only half of an anti-strat. Sightline Zero also looks for where the team's results break, by comparing two groups of its own rounds:

> NRG's retakes break on site S3: after a plant there they won 11 of 37 (30%), against 9 of 16 (56%) on site S2.
> A gap this size comes from luck about 1 time in 15. Counter idea: if the hit can go either way, take S3 and play the post-plant.

> On Lotus attack, when s0m dies first, NRG won 1 of 15 (7%); when a teammate dies first, 24 of 58 (41%).
> A gap this size comes from luck about 1 time in 87.

The checks: retakes and post-plants by site, the first death compared with **a teammate's** first death (losing the opening hurts every team, so that is the fair baseline), rounds where the Operator was traded in the first 20 s, and the team's setups compared **within full buys only**, so a setup that simply comes with having money cannot look like a winning one. Each line is tagged strong (luck less than 1 time in 20, 10+ rounds a side), moderate (less than 1 in 5) or weak, and is only written when both groups are big enough.

### Predictability, against the league

Six habits an opposing analyst finds first (plants on the same site, pistol plants, plant timing, the top setup repeated, the same Operator holder, the same player in the first duel), measured the same way for every team with 24+ rounds on that map and side:

> Cloud9, Lotus defence: OXY got or gave the first kill in 57 of 134 rounds (43%). League median 33%. More predictable than 95% of 41 teams.

Use it on Cloud9 to see what opponents can read, or on an opponent to see what they repeat.

### Utility and Operator, with the evidence

Findings come out in the form the category brief asks for, each with its sample size:

> On Lotus defence, NRG put Vyse's Razorvine 12 m from site S1, on the attackers' approach, in 43% of the rounds they played Vyse.
> 50 of 117 rounds, within 4 m, usually 22 s into the round (1:18 on the round clock). Mostly brawk (36). Rounds won when used: 54%.

> NRG had an Operator in 12% of defence rounds on Lotus.
> 14 of 117 rounds. Pistol / eco: 0/21 · Half buy: 0/16 · Full buy: 14/80. Holders: mada 13, skuba 1.

(Real output from the GRID data, VCT Americas 2025 and Masters Toronto.)

- **Utility setups.** Placeable and sentinel utility first (trapwires, alarm bots, turrets, Vyse and Deadlock walls, Chamber trips), then recon, then smokes, flashes and stalls. Repeated spots are found by clustering cast positions, and each spot is scored against the rounds the team actually played that agent, which is the fair denominator.
- **Operator profiler.** Who holds the Operator at the end of each buy phase, the buy rate by economy band, where the Operator player kills and dies, split into 0-20 s, 20-40 s and 40 s+, and how far forward they play between the two spawns.
- **Evidence for every number.** Click a spot: the table lists every round behind it, with date, opponent, map, round number, round clock, player, result and the UTC time of the moment for finding it in the broadcast.
- **Scouting report.** One page of findings with a strength label (strong, moderate, weak), counter ideas built from the measured timing, copy as Markdown, and print.
- **Self-scout.** The same analysis on Cloud9 and Cloud9 GC.
- **Filters.** Opponent team, map, side, 2025-2026 or 2026 only, patch (that patch and newer), agents the team played (rounds with every selected agent), full buys only, pistol rounds only. Evidence tables export as CSV.

Maps are drawn from the data itself: every 1.5 m cell where something happened in pro play is filled, so the walkable space shows and walls stay dark. No Riot artwork is used. Bomb sites are found by clustering plant positions, and the coach can name them (A, B, C).

## What it does not do

- **Landing spots are not shown.** GRID records where an ability was cast, not where it landed. For placeable utility the caster sets it down within a few metres, so the cast spot is a fair stand-in. For smokes, flashes and stalls the app says "cast from" and never claims a landing spot.
- **VCT Americas 2025 positions are coarser.** That season has movement samples once a second instead of five times, so cast positions can be a few metres off. Game Changers NA and Masters Toronto use 5 samples a second.
- **Operator deaths are approximate.** GRID says the player held an Operator at the end of the buy phase, not what was in hand when they died. A death of the Operator holder counts as an Operator fight, and the app labels it that way.
- **Small samples are flagged.** Under 24 rounds the app shows a warning, and every finding carries its count.
- **Counters are comparisons, not proof of cause.** A gap between two groups of rounds says where a team has lost, not why. The luck check is a two-proportion z-test; the app runs many of them per screen, so expect an occasional "moderate" line to be luck. "Strong" lines are the ones to plan around.

## How to run

You need Node 20+, Python 3.14+ (for `compression.zstd`; no Python packages), git and about 400 MB of disk.

```bash
# 1. The GRID data, next to this project (never inside it). Only the VALORANT files this app uses:
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
cd stl-hackathon-2026-grid-starter
git sparse-checkout set val val-ability-supplements meta
cd ..

# 2. This project
git clone https://github.com/rizkyrakhman23/sightline-zero.git
cd sightline-zero
npm install

# 3. Build the local round files (about 20 minutes on a 4-thread laptop, cached afterwards)
python pipeline/extract.py          # VCT Americas, Masters Toronto, Game Changers NA
python pipeline/build_index.py
npm run baselines                   # league values for the predictability screen, about 30 s

# 4. Open the app
npm run dev                         # http://localhost:5173
```

**Judge demo (aggregate results only).** `npm run demo:build` writes `public/demo/`: for every team with 3+ matches, the spot centres, shares, Operator fight counts in 4 m cells, findings, habits and the Cloud9 match preps, with every evidence row and UTC moment removed (`looksAggregate()` refuses to write a file that still holds one, and `test/demo.test.ts` checks the committed files again). The only per-round items are the "rounds to watch" lists (date, event, opponent, round number). This bundle is committed and GitHub Pages serves it at https://rizkyrakhman23.github.io/sightline-zero/. The organizers' pinned guidance in the hackathon Discord (C9 Julien C., Sky's The Limit Support) says heatmaps and match summaries may appear in public hackathon materials under LICENSE.md section 4(b), and that public deployments must come down if they ask in writing (section 6); we will take it down on request. Locally, open `http://localhost:5173/?demo`.

`STL_DATA_DIR` points the pipeline at the data if it lives elsewhere. `python pipeline/extract.py --events all` processes every VALORANT series in the repository.

Tests: `npm run test:unit` (23 tests: the engine on small hand-made fixtures, and a check that the committed demo bundle holds aggregates only) and `npm run build` (strict TypeScript and production bundle).

## The GRID data license

The data is licensed for this hackathon only and must not be redistributed. This repository contains no match data:

- the pipeline reads the official repository from a local clone and writes to `derived/`, which is git-ignored;
- the dev server serves `derived/` locally, and the production build never includes it, so a deployed copy of the app ships empty and asks for a local folder;
- the browser app reads files from the user's own machine and uploads nothing.

## How it works

| Step | File | What it does |
|---|---|---|
| Extract | `pipeline/extract.py` | Streams each zstd GRID feed, parsing only rounds, kills, ability casts and plants. Joins each cast to the ability supplement on `grid_event_id` for the precise caster position and aim. Handles rolled-back maps and restarted rounds. One small JSON file per series. |
| Index | `pipeline/build_index.py` | Series, teams, players, the ability catalogue and, per map, the silhouette, spawn areas and bomb sites (k-means over plant positions). |
| Engine | `src/engine/scout.ts` | Collects a team's rounds with filters, clusters casts per ability (greedy density clustering over distinct rounds), builds the Operator profile. Pure functions, unit tested. |
| Findings | `src/engine/report.ts` | Turns measured numbers into sentences, places them relative to the sites, and adds counter ideas only when the frequency supports one. |
| Counters | `src/engine/antistrat.ts` | Two-group comparisons of a team's own rounds (retake by site, first death, Operator trade, setups in full buys) with a two-proportion z-test turned into plain words. |
| Predictability | `src/engine/predictability.ts`, `scripts/build-baselines.ts` | Six habits measured for every team, map and side; the league values are numbers only. |
| Match prep | `src/engine/matchprep.ts` | The opponent's three most played maps, both sides, our own readable habits, rounds to watch. |
| Judge demo | `src/engine/demo.ts`, `scripts/build-demo.ts`, `src/DemoApp.tsx` | The same screens from an aggregate-only bundle. |
| App | `src/App.tsx`, `src/components/` | React 19 + Vite + Tailwind. Canvas map, spot list, evidence table, report. |

## JetBrains tools

See [JETBRAINS_WORKFLOW.md](JETBRAINS_WORKFLOW.md) for which JetBrains tools were used and what each one did.

## License

Code: MIT ([LICENSE](LICENSE)). GRID data: proprietary, not included, see the data repository's license.
