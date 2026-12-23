// Scouting engine: turns rounds of one team into tendencies with the evidence behind them.
// Pure functions, no DOM, so they are unit tested with node --test.

import type { Cast, Kill, Round, ScoutRound, SeriesFile, Side, XY } from '../data/types.ts';
import { abilityCategory, castSpotIsPlacement, type AbilityCategory } from './abilities.ts';

export interface RoundFilter {
  map?: string;
  side?: Side;
  opponents?: string[];
  games?: Set<string>;
  rounds?: number[];
  agents?: string[];
  /** ISO date; rounds from series scheduled before it are dropped */
  since?: string;
  /** only rounds where the scouted team spent at least this much on loadout */
  minLoadout?: number;
}

export const PISTOL_ROUNDS = [1, 13];

function teamAgents(round: Round, teamId: string): Set<string> {
  const agents = new Set<string>();
  for (const player of Object.values(round.players)) {
    if (player.team === teamId && player.agent) agents.add(player.agent);
  }
  return agents;
}

export function agentsPlayed(rounds: ScoutRound[], teamId: string): { agent: string; rounds: number }[] {
  const counts = new Map<string, number>();
  for (const scoutRound of rounds) {
    for (const agent of teamAgents(scoutRound.round, teamId)) {
      counts.set(agent, (counts.get(agent) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([agent, rounds]) => ({ agent, rounds }))
    .sort((a, b) => b.rounds - a.rounds || a.agent.localeCompare(b.agent));
}

/** Every round the team played in the given series, seen from its side. */
export function collectRounds(series: SeriesFile[], teamId: string, filter: RoundFilter = {}): ScoutRound[] {
  const out: ScoutRound[] = [];
  for (const s of series) {
    if (!(teamId in s.teams)) continue;
    if (filter.since && s.date < filter.since) continue;
    for (const g of s.games) {
      if (filter.map && g.map !== filter.map) continue;
      for (const r of g.rounds) {
        if (filter.games && !filter.games.has(g.id)) continue;
        if (filter.rounds && !filter.rounds.includes(r.n)) continue;
        const side = r.sides[teamId];
        if (!side) continue;
        if (filter.side && side !== filter.side) continue;
        if (filter.agents?.length) {
          const agents = teamAgents(r, teamId);
          if (!filter.agents.every((agent) => agents.has(agent))) continue;
        }
        const opponent = Object.keys(r.sides).find((t) => t !== teamId) ?? '';
        if (filter.opponents?.length && !filter.opponents.includes(opponent)) continue;
        if (filter.minLoadout && (r.loadout[teamId] ?? 0) < filter.minLoadout) continue;
        out.push({
          seriesId: s.series_id,
          event: s.event,
          date: s.date,
          gameId: g.id,
          map: g.map,
          opponent,
          side,
          won: r.winner === teamId,
          round: r
        });
      }
    }
  }
  return out;
}

export function roundKey(r: ScoutRound): string {
  return `${r.gameId}#${r.round.n}`;
}

/** A pointer back to the moment, so a coach can open the VOD and check it. */
export interface Evidence {
  seriesId: string;
  gameId: string;
  map: string;
  date: string;
  event: string;
  opponent: string;
  side: Side;
  round: number;
  /** seconds after the buy phase ended; negative = during the buy phase */
  t: number;
  /** UTC wall time of the moment, ms */
  at: number;
  player: string;
  won: boolean;
  pos: XY;
}

function evidence(r: ScoutRound, t: number, player: string, pos: XY): Evidence {
  return {
    seriesId: r.seriesId,
    gameId: r.gameId,
    map: r.map,
    date: r.date,
    event: r.event,
    opponent: r.opponent,
    side: r.side,
    round: r.round.n,
    t,
    at: r.round.t1 + Math.round(t * 1000),
    player,
    won: r.won,
    pos
  };
}

export interface Cluster {
  x: number;
  y: number;
  radius: number;
  /** distinct rounds with at least one event in the cluster */
  rounds: number;
  items: Evidence[];
}

const dist2 = (a: XY, b: XY) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/**
 * Greedy density clustering. Repeatedly takes the point whose neighbourhood covers the most
 * distinct rounds, turns that neighbourhood into a cluster and removes it. Deterministic, and
 * cheap enough for a few thousand points.
 */
export function clusterEvidence(items: Evidence[], radius: number, minRounds = 2): Cluster[] {
  const r2 = radius * radius;
  let left = items.slice();
  const clusters: Cluster[] = [];
  while (left.length) {
    let best = -1;
    let bestRounds = 0;
    let bestMembers: number[] = [];
    for (let i = 0; i < left.length; i++) {
      const members: number[] = [];
      const rounds = new Set<string>();
      for (let j = 0; j < left.length; j++) {
        if (dist2(left[i].pos, left[j].pos) <= r2) {
          members.push(j);
          rounds.add(`${left[j].gameId}#${left[j].round}`);
        }
      }
      if (rounds.size > bestRounds || (rounds.size === bestRounds && members.length > bestMembers.length)) {
        best = i;
        bestRounds = rounds.size;
        bestMembers = members;
      }
    }
    if (best < 0 || bestRounds < minRounds) break;
    const picked = bestMembers.map((j) => left[j]);
    const x = picked.reduce((s, e) => s + e.pos[0], 0) / picked.length;
    const y = picked.reduce((s, e) => s + e.pos[1], 0) / picked.length;
    clusters.push({ x: Math.round(x), y: Math.round(y), radius, rounds: bestRounds, items: picked });
    const taken = new Set(bestMembers);
    left = left.filter((_, j) => !taken.has(j));
  }
  return clusters;
}

export interface UtilitySpot {
  ability: string;
  category: AbilityCategory;
  agent: string;
  cluster: Cluster;
  /** rounds where the team had this agent on the scouted side: the fair denominator */
  agentRounds: number;
  share: number;
  /** median seconds after the buy phase ended */
  medianT: number;
  /** share of casts made in the buy phase or the first 20 seconds */
  earlyShare: number;
  players: Record<string, number>;
  winRate: number;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const v = values.slice().sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export interface UtilityOptions {
  /** cluster radius in game units (cm) */
  radius?: number;
  minRounds?: number;
  categories?: AbilityCategory[];
  /** only casts made before this many seconds into the round */
  beforeT?: number;
}

/** Where the team puts each ability, as clusters with a frequency over the rounds it could. */
export function utilitySpots(rounds: ScoutRound[], teamId: string, opts: UtilityOptions = {}): UtilitySpot[] {
  const radius = opts.radius ?? 400;
  const minRounds = opts.minRounds ?? 3;
  const cats = opts.categories ?? ['placeable'];
  const byAbility = new Map<string, { agent: string; items: Evidence[] }>();
  const agentRounds = new Map<string, number>();

  for (const r of rounds) {
    const agents = teamAgents(r.round, teamId);
    for (const a of agents) agentRounds.set(a, (agentRounds.get(a) ?? 0) + 1);
    for (const c of r.round.casts as Cast[]) {
      const [t, pid, ability, pos] = c;
      const p = r.round.players[pid];
      if (!p || p.team !== teamId || !pos) continue;
      if (!cats.includes(abilityCategory(ability)) && !(cats.includes('placeable') && castSpotIsPlacement(ability))) continue;
      if (opts.beforeT !== undefined && t > opts.beforeT) continue;
      const entry = byAbility.get(ability) ?? { agent: p.agent ?? '?', items: [] };
      entry.items.push(evidence(r, t, pid, pos));
      byAbility.set(ability, entry);
    }
  }

  const spots: UtilitySpot[] = [];
  for (const [ability, { agent, items }] of byAbility) {
    const denom = agentRounds.get(agent) ?? 0;
    if (!denom) continue;
    for (const cluster of clusterEvidence(items, radius, minRounds)) {
      const players: Record<string, number> = {};
      for (const e of cluster.items) players[e.player] = (players[e.player] ?? 0) + 1;
      const roundsWon = new Set(cluster.items.filter((e) => e.won).map((e) => `${e.gameId}#${e.round}`)).size;
      spots.push({
        ability,
        category: abilityCategory(ability),
        agent,
        cluster,
        agentRounds: denom,
        share: cluster.rounds / denom,
        medianT: median(cluster.items.map((e) => e.t)),
        earlyShare: cluster.items.filter((e) => e.t <= 20).length / cluster.items.length,
        players,
        winRate: roundsWon / cluster.rounds
      });
    }
  }
  return spots.sort((a, b) => b.share - a.share || b.cluster.rounds - a.cluster.rounds);
}

// ---------------------------------------------------------------- Operator profiler

export const SNIPERS = ['operator'];
const TWO_SPAWN_MAPS = new Set(['fracture']);

export interface OpEngagement extends Evidence {
  kind: 'kill' | 'death';
  /** 0 = at own spawn, 1 = at the enemy spawn, along the straight line between the spawns */
  push: number | null;
}

export interface OperatorProfile {
  rounds: number;
  roundsWithOp: number;
  buyRate: number;
  /** rounds holding an Operator at the end of the buy phase, per player */
  holders: Record<string, number>;
  holderAgents: Record<string, number>;
  /** buy rate split by the team's loadout value at the end of the buy phase */
  byEconomy: { label: string; rounds: number; withOp: number }[];
  engagements: OpEngagement[];
  /** share of engagements in 0-20 s, 20-40 s and after 40 s */
  windows: { label: string; from: number; to: number; count: number }[];
  /** times the main Operator holder changed from one Op round to the next */
  handoffs: number;
  spots: Cluster[];
}

function push(pos: XY | null, own: XY | undefined, enemy: XY | undefined): number | null {
  if (!pos || !own || !enemy) return null;
  const dx = enemy[0] - own[0];
  const dy = enemy[1] - own[1];
  const len2 = dx * dx + dy * dy;
  if (!len2) return null;
  const t = ((pos[0] - own[0]) * dx + (pos[1] - own[1]) * dy) / len2;
  return Math.max(0, Math.min(1, t));
}

function spawnCentres(r: ScoutRound, teamId: string): { own?: XY; enemy?: XY } {
  const own: XY[] = [];
  const enemy: XY[] = [];
  for (const p of Object.values(r.round.players)) {
    if (!p.spawn) continue;
    (p.team === teamId ? own : enemy).push(p.spawn);
  }
  const avg = (ps: XY[]): XY | undefined =>
    ps.length ? [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length] : undefined;
  return { own: avg(own), enemy: avg(enemy) };
}

export const ECONOMY_BANDS = [
  { label: 'Pistol / eco (< $10k)', min: 0, max: 10000 },
  { label: 'Half buy ($10k-20k)', min: 10000, max: 20000 },
  { label: 'Full buy ($20k+)', min: 20000, max: Infinity }
];

export function operatorProfile(rounds: ScoutRound[], teamId: string, spotRadius = 500): OperatorProfile {
  const holders: Record<string, number> = {};
  const holderAgents: Record<string, number> = {};
  const engagements: OpEngagement[] = [];
  const bands = ECONOMY_BANDS.map((b) => ({ ...b, rounds: 0, withOp: 0 }));
  let roundsWithOp = 0;
  let previous: string | null = null;
  let handoffs = 0;

  for (const r of rounds) {
    const ops = Object.entries(r.round.players).filter(
      ([, p]) => p.team === teamId && p.inv.some((w) => SNIPERS.includes(w))
    );
    const loadout = r.round.loadout[teamId] ?? 0;
    const band = bands.find((b) => loadout >= b.min && loadout < b.max);
    if (band) {
      band.rounds++;
      if (ops.length) band.withOp++;
    }
    if (!ops.length) continue;
    roundsWithOp++;
    const holderIds = new Set(ops.map(([pid]) => pid));
    for (const [pid, p] of ops) {
      holders[pid] = (holders[pid] ?? 0) + 1;
      if (p.agent) holderAgents[p.agent] = (holderAgents[p.agent] ?? 0) + 1;
    }
    const main = ops[0][0];
    if (previous && previous !== main) handoffs++;
    previous = main;
    // Fracture has two attacker spawns, so a line between spawn centres means nothing there.
    const { own, enemy } = TWO_SPAWN_MAPS.has(r.map) ? {} : spawnCentres(r, teamId);
    for (const k of r.round.kills as Kill[]) {
      const [t, killer, victim, weapon, kpos, vpos] = k;
      if (holderIds.has(killer) && weapon && SNIPERS.includes(weapon) && kpos) {
        engagements.push({ ...evidence(r, t, killer, kpos), kind: 'kill', push: push(kpos, own, enemy) });
      } else if (holderIds.has(victim) && vpos) {
        // The holder died; GRID does not say what was in hand, so this counts the Operator
        // player's death spot, which is where the angle was lost.
        engagements.push({ ...evidence(r, t, victim, vpos), kind: 'death', push: push(vpos, own, enemy) });
      }
    }
  }

  const windows = [
    { label: '0-20 s', from: -Infinity, to: 20, count: 0 },
    { label: '20-40 s', from: 20, to: 40, count: 0 },
    { label: '40 s+', from: 40, to: Infinity, count: 0 }
  ];
  for (const e of engagements) {
    const w = windows.find((w) => e.t > w.from && e.t <= w.to) ?? windows[windows.length - 1];
    w.count++;
  }

  return {
    rounds: rounds.length,
    roundsWithOp,
    buyRate: rounds.length ? roundsWithOp / rounds.length : 0,
    holders,
    holderAgents,
    byEconomy: bands.map(({ label, rounds: n, withOp }) => ({ label, rounds: n, withOp })),
    engagements,
    windows,
    handoffs,
    spots: clusterEvidence(engagements, spotRadius, 2)
  };
}

// ---------------------------------------------------------------- plain-language findings

export const pct = (x: number) => `${Math.round(x * 100)}%`;

export function clockLabel(t: number): string {
  if (t < 0) return 'buy phase';
  // The 1:40 round clock stops at the plant, so anything later happened after the spike went down.
  if (t >= 100) return 'after the plant';
  const left = Math.round(100 - t);
  const m = Math.floor(left / 60);
  const s = left % 60;
  return `${m}:${String(s).padStart(2, '0')} on the round clock`;
}

export interface Finding {
  headline: string;
  evidence: string;
  counter?: string;
  strength: 'strong' | 'moderate' | 'weak';
}

export function strengthOf(hits: number, total: number): Finding['strength'] {
  if (total >= 20 && hits / total >= 0.5) return 'strong';
  if (total >= 8 && hits / total >= 0.3) return 'moderate';
  return 'weak';
}
