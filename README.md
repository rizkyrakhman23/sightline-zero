# Sightline Zero

**Opponent utility and Operator scouting for VALORANT coaches, built on the official GRID match data.**

Pick an opponent, a map and a side. Sightline Zero shows where that team puts its placeable utility, who holds the Operator and where it fights, and how often, with the rounds behind every number so a coach can open the VOD at the right moment instead of scrubbing through it.

Built for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**, Category 1 (VALORANT / Game Changers: Tactical Scouting, Utility Placement & Operator Profiler).

## What a coach gets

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
- **Filters.** Opponent team, map, side, 2025-2026 or 2026 only, full buys only.

Maps are drawn from the data itself: every 1.5 m cell where something happened in pro play is filled, so the walkable space shows and walls stay dark. No Riot artwork is used. Bomb sites are found by clustering plant positions, and the coach can name them (A, B, C).

## What it does not do

- **Landing spots are not shown.** GRID records where an ability was cast, not where it landed. For placeable utility the caster sets it down within a few metres, so the cast spot is a fair stand-in. For smokes, flashes and stalls the app says "cast from" and never claims a landing spot.
- **VCT Americas 2025 positions are coarser.** That season has movement samples once a second instead of five times, so cast positions can be a few metres off. Game Changers NA and Masters Toronto use 5 samples a second.
- **Operator deaths are approximate.** GRID says the player held an Operator at the end of the buy phase, not what was in hand when they died. A death of the Operator holder counts as an Operator fight, and the app labels it that way.
- **Small samples are flagged.** Under 24 rounds the app shows a warning, and every finding carries its count.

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

# 4. Open the app
npm run dev                         # http://localhost:5173
```

`STL_DATA_DIR` points the pipeline at the data if it lives elsewhere. `python pipeline/extract.py --events all` processes every VALORANT series in the repository.

Tests: `npm run test:unit` (engine tests on a small hand-made fixture) and `npm run build` (strict TypeScript and production bundle).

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
| App | `src/App.tsx`, `src/components/` | React 19 + Vite + Tailwind. Canvas map, spot list, evidence table, report. |

## JetBrains tools

See [JETBRAINS_WORKFLOW.md](JETBRAINS_WORKFLOW.md) for which JetBrains tools were used and what each one did.

## License

Code: MIT ([LICENSE](LICENSE)). GRID data: proprietary, not included, see the data repository's license.
