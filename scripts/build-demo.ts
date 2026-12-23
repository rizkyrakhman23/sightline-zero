// Builds the judge demo bundle in public/demo/ from the local GRID copy: aggregates only.
// It is committed and hosted on GitHub Pages: the organizers' pinned license guidance allows heatmaps
// and match summaries in public hackathon materials (LICENSE.md section 4(b)).
//   npm run baselines && npm run demo:build
// Every file is checked with looksAggregate() before it is written, so an evidence row or a UTC
// time cannot slip into the bundle by accident.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataIndex, SeriesFile, Side } from '../src/data/types.ts';
import { collectRounds } from '../src/engine/scout.ts';
import { buildMatchPrep } from '../src/engine/matchprep.ts';
import { looksAggregate, publicPrep, sideView, type DemoTeam } from '../src/engine/demo.ts';
import type { Baselines } from '../src/engine/predictability.ts';

const root = join(import.meta.dirname, '..', 'derived');
const outDir = join(import.meta.dirname, '..', 'public', 'demo');
const index: DataIndex = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
let baselines: Baselines | null = null;
try {
  baselines = JSON.parse(readFileSync(join(root, 'baselines.json'), 'utf8'));
} catch {
  console.warn('no derived/baselines.json: run npm run baselines first for league comparisons');
}
const files = new Map<string, SeriesFile>(
  index.series.map((s) => [s.id, JSON.parse(readFileSync(join(root, 'series', `${s.id}.json`), 'utf8')) as SeriesFile])
);

const MIN_SERIES = 3;
const MIN_ROUNDS = 12;
const teamName = (id: string) => index.teams.find((t) => t.id === id)?.name ?? id;
const playerName = (id: string) => index.players[id]?.name ?? id;
const league = (events: string[]) => {
  const e = events[events.length - 1] ?? '';
  return e.startsWith('Game Changers') ? 'GC' : e.startsWith('VCT Americas') ? 'VCT Americas' : e.startsWith('VALORANT Masters') ? 'Masters' : e;
};

function write(name: string, value: unknown) {
  if (!looksAggregate(value)) throw new Error(`${name} holds event-level fields; refusing to write it`);
  writeFileSync(join(outDir, name), JSON.stringify(value));
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(join(outDir, 'teams'), { recursive: true });
mkdirSync(join(outDir, 'prep'), { recursive: true });

const teams = index.teams.filter((t) => t.series >= MIN_SERIES);
const usedPlayers = new Set<string>();
const teamList: { id: string; name: string; league: string; series: number; maps: string[] }[] = [];

for (const team of teams) {
  const mine = index.series.filter((s) => team.id in s.teams).map((s) => files.get(s.id)!);
  const out: DemoTeam = { id: team.id, name: team.name, league: league(team.events), series: team.series, maps: {} };
  const maps = new Set(mine.flatMap((f) => f.games.map((g) => g.map)));
  for (const map of maps) {
    const info = index.maps[map];
    if (!info) continue;
    const ctx = { sites: info.sites, spawn: info.spawn };
    for (const side of ['defender', 'attacker'] as Side[]) {
      const rounds = collectRounds(mine, team.id, { map, side });
      if (rounds.length < MIN_ROUNDS) continue;
      const view = sideView({ rounds, teamId: team.id, team: team.name, map, side, ctx, baselines, playerName });
      (out.maps[map] ??= {})[side] = view;
      for (const l of Object.values(view.spots)) for (const s of l) for (const p of Object.keys(s.players)) usedPlayers.add(p);
      for (const p of Object.keys(view.op.holders)) usedPlayers.add(p);
      for (const p of [...view.openings.firstKills, ...view.openings.firstDeaths]) usedPlayers.add(p.player);
    }
  }
  if (!Object.keys(out.maps).length) continue;
  write(`teams/${team.id}.json`, out);
  teamList.push({ id: team.id, name: team.name, league: out.league, series: team.series, maps: Object.keys(out.maps) });
}

// Match prep: Cloud9 against every VCT Americas team, Cloud9 GC against every Game Changers team.
const preps: { us: string; them: string; file: string }[] = [];
for (const usName of ['Cloud9', 'Cloud9 GC']) {
  const us = index.teams.find((t) => t.name === usName);
  if (!us) continue;
  const usFiles = index.series.filter((s) => us.id in s.teams).map((s) => files.get(s.id)!);
  const wanted = usName === 'Cloud9' ? 'VCT Americas' : 'GC';
  for (const them of teamList.filter((t) => t.id !== us.id && t.league === wanted)) {
    const themFiles = index.series.filter((s) => them.id in s.teams).map((s) => files.get(s.id)!);
    const model = publicPrep(
      buildMatchPrep({ index, themId: them.id, usId: us.id, them: themFiles, us: usFiles, baselines, siteNames: {}, teamName, playerName })
    );
    const file = `prep/${us.id}-${them.id}.json`;
    write(file, model);
    preps.push({ us: us.id, them: them.id, file });
  }
}

const maps = Object.fromEntries(Object.entries(index.maps).map(([m, info]) => [m, info]));
write('index.json', {
  built: new Date().toISOString().slice(0, 10),
  matches: index.series.length,
  teams: teamList,
  players: Object.fromEntries([...usedPlayers].map((p) => [p, playerName(p)])),
  maps,
  preps
});
console.log(`demo: ${teamList.length} teams, ${preps.length} match preps -> ${outDir}`);
