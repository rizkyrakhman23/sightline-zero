// The judge demo: everything the screens show, computed ahead from the local GRID copy, with the
// round-level rows taken out. What remains is counts, shares, cluster centres and findings:
// aggregate results, which the data license lets us show to judges. No event, timestamp or
// per-round row is written.

import type { ScoutRound, Side, XY } from '../data/types.ts';
import { openings, operatorEarlyDeath, plantSites, type OpeningStats, type Rate } from './antistrat.ts';
import type { AbilityCategory } from './abilities.ts';
import { habits, type Baselines } from './predictability.ts';
import { habitViews, type HabitView, type MatchPrepModel } from './matchprep.ts';
import { antiStratFindings, operatorFindings, utilityFindings, type PlaceContext } from './report.ts';
import { operatorProfile, utilitySpots, type Finding, type OperatorProfile, type UtilitySpot } from './scout.ts';

export type DemoLens = 'placeable' | 'recon' | 'cast-from';
export const DEMO_LENSES: Record<DemoLens, AbilityCategory[]> = {
  placeable: ['placeable'],
  recon: ['recon'],
  'cast-from': ['smoke', 'flash', 'stall']
};

export interface SpotLite {
  ability: string;
  agent: string;
  x: number;
  y: number;
  radius: number;
  rounds: number;
  agentRounds: number;
  share: number;
  medianT: number;
  /** rounds per player id */
  players: Record<string, number>;
  winRate: number;
}

/** Operator fights binned to a 4 m grid: [x, y, time window 0..2, 1 = kill / 0 = death, count]. */
export type HeatCell = [number, number, number, number, number];

export interface OpLite extends Omit<OperatorProfile, 'engagements' | 'spots'> {
  kills: number;
  deaths: number;
  heat: HeatCell[];
}

export interface SideView {
  rounds: number;
  games: number;
  matches: number;
  spots: Record<DemoLens, SpotLite[]>;
  op: OpLite;
  findings: { utility: Finding[]; recon: Finding[]; operator: Finding[]; counters: Finding[] };
  habits: HabitView[];
  plants: ReturnType<typeof plantSites>;
  openings: OpeningStats;
  opTrade: { died: Rate; survived: Rate };
}

export interface DemoTeam {
  id: string;
  name: string;
  league: string;
  series: number;
  /** map -> side -> view */
  maps: Record<string, Partial<Record<Side, SideView>>>;
}

const HEAT_CELL = 400;

export function spotLite(s: UtilitySpot): SpotLite {
  return {
    ability: s.ability,
    agent: s.agent,
    x: s.cluster.x,
    y: s.cluster.y,
    radius: s.cluster.radius,
    rounds: s.cluster.rounds,
    agentRounds: s.agentRounds,
    share: Math.round(s.share * 1000) / 1000,
    medianT: Math.round(s.medianT * 10) / 10,
    players: s.players,
    winRate: Math.round(s.winRate * 1000) / 1000
  };
}

export function opLite(op: OperatorProfile): OpLite {
  const { engagements, spots: _spots, ...rest } = op;
  const bins = new Map<string, HeatCell>();
  for (const e of engagements) {
    const w = op.windows.findIndex((x) => e.t > x.from && e.t <= x.to);
    const cell: [number, number] = [Math.floor(e.pos[0] / HEAT_CELL), Math.floor(e.pos[1] / HEAT_CELL)];
    const kind = e.kind === 'kill' ? 1 : 0;
    const key = `${cell[0]},${cell[1]},${w},${kind}`;
    const c = bins.get(key) ?? [cell[0] * HEAT_CELL + HEAT_CELL / 2, cell[1] * HEAT_CELL + HEAT_CELL / 2, w < 0 ? 2 : w, kind, 0];
    c[4]++;
    bins.set(key, c);
  }
  return {
    ...rest,
    windows: rest.windows.map((w) => ({ ...w, from: Number.isFinite(w.from) ? w.from : -1, to: Number.isFinite(w.to) ? w.to : 999 })),
    kills: engagements.filter((e) => e.kind === 'kill').length,
    deaths: engagements.filter((e) => e.kind === 'death').length,
    heat: [...bins.values()]
  };
}

export function sideView(opts: {
  rounds: ScoutRound[];
  teamId: string;
  team: string;
  map: string;
  side: Side;
  ctx: PlaceContext;
  baselines: Baselines | null;
  playerName: (id: string) => string;
}): SideView {
  const { rounds, teamId, team, map, side, ctx, playerName } = opts;
  const op = operatorProfile(rounds, teamId);
  const spots = Object.fromEntries(
    (Object.keys(DEMO_LENSES) as DemoLens[]).map((l) => [l, utilitySpots(rounds, teamId, { categories: DEMO_LENSES[l] })])
  ) as Record<DemoLens, UtilitySpot[]>;
  return {
    rounds: rounds.length,
    games: new Set(rounds.map((r) => r.gameId)).size,
    matches: new Set(rounds.map((r) => r.seriesId)).size,
    spots: Object.fromEntries((Object.keys(spots) as DemoLens[]).map((l) => [l, spots[l].slice(0, 10).map(spotLite)])) as Record<DemoLens, SpotLite[]>,
    op: opLite(op),
    findings: {
      utility: utilityFindings(team, map, side, spots.placeable, ctx, playerName),
      recon: utilityFindings(team, map, side, spots.recon, ctx, playerName, 3),
      operator: operatorFindings(team, map, side, op, ctx, playerName),
      counters: antiStratFindings(team, side, rounds, teamId, op, spots.placeable, ctx, playerName)
    },
    habits: habitViews(habits(rounds, teamId, side, ctx, op, spots.placeable, playerName), side, map, opts.baselines),
    plants: plantSites(rounds, ctx.sites),
    openings: openings(rounds, teamId),
    opTrade: operatorEarlyDeath(op, rounds, teamId, 20)
  };
}

/** Match prep for the public demo: the UTC moment of each round to watch is dropped. */
export function publicPrep(m: MatchPrepModel): MatchPrepModel {
  return { ...m, maps: m.maps.map((p) => ({ ...p, vod: p.vod.map(({ at: _at, ...v }) => v) })) };
}

/** True when an object holds nothing that looks like a single event: no UTC times, no evidence rows. */
export function looksAggregate(value: unknown): boolean {
  const bad = new Set(['at', 'items', 'engagements', 't1', 'kills_list', 'casts']);
  const walk = (v: unknown): boolean => {
    if (Array.isArray(v)) return v.every(walk);
    if (v && typeof v === 'object') return Object.entries(v).every(([k, x]) => !bad.has(k) && walk(x));
    return true;
  };
  return walk(value);
}

export type { XY };
