// Measures every habit for every team, map and side in the derived data and writes the league
// values to derived/baselines.json (numbers only, no events). Run after pipeline/build_index.py:
//   npm run baselines

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataIndex, SeriesFile, Side } from '../src/data/types.ts';
import { collectRounds, operatorProfile, utilitySpots } from '../src/engine/scout.ts';
import { habits, type Baselines } from '../src/engine/predictability.ts';

const root = join(import.meta.dirname, '..', 'derived');
const index: DataIndex = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
const files: SeriesFile[] = index.series.map((s) => JSON.parse(readFileSync(join(root, 'series', `${s.id}.json`), 'utf8')));

const MIN_ROUNDS = 24;
const out: Baselines = {};
let measured = 0;
for (const team of index.teams) {
  const mine = files.filter((f) => team.id in f.teams);
  const maps = new Set(mine.flatMap((f) => f.games.map((g) => g.map)));
  for (const map of maps) {
    const info = index.maps[map];
    if (!info) continue;
    const ctx = { sites: info.sites, spawn: info.spawn };
    for (const side of ['attacker', 'defender'] as Side[]) {
      const rounds = collectRounds(mine, team.id, { map, side });
      if (rounds.length < MIN_ROUNDS) continue;
      const op = operatorProfile(rounds, team.id);
      const placeable = utilitySpots(rounds, team.id, { categories: ['placeable'] });
      measured++;
      for (const h of habits(rounds, team.id, side, ctx, op, placeable, (id) => id)) {
        ((((out[map] ??= {})[side] ??= {})[h.id] ??= []) as number[]).push(Math.round(h.value * 1000) / 1000);
      }
    }
  }
}
writeFileSync(join(root, 'baselines.json'), JSON.stringify(out));
console.log(`baselines: ${measured} team-map-side samples with ${MIN_ROUNDS}+ rounds, ${Object.keys(out).length} maps`);
