// Anti-strat: what has actually beaten a team, measured on its own rounds.
// Every comparison carries both counts and a plain-language chance check, so a coach can see
// when a gap is real and when it is the kind of gap small samples produce by luck.

import type { ScoutRound, Site, XY } from '../data/types.ts';
import type { OperatorProfile, UtilitySpot } from './scout.ts';

export interface Rate {
  hits: number;
  n: number;
}

export const share = (r: Rate) => (r.n ? r.hits / r.n : 0);

/** Two-sided p-value of a two-proportion z-test (normal approximation). 1 when either side is empty. */
export function twoPropP(a: Rate, b: Rate): number {
  if (!a.n || !b.n || a.hits / a.n === b.hits / b.n) return 1;
  const p = (a.hits + b.hits) / (a.n + b.n);
  const se = Math.sqrt(p * (1 - p) * (1 / a.n + 1 / b.n));
  if (!se) return a.hits / a.n === b.hits / b.n ? 1 : 0;
  const z = Math.abs(a.hits / a.n - b.hits / b.n) / se;
  return Math.min(1, 2 * (1 - normalCdf(z)));
}

function normalCdf(z: number): number {
  // Abramowitz and Stegun 26.2.17, accurate to about 1e-7.
  const t = 1 / (1 + 0.2316419 * z);
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const tail = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return 1 - tail;
}

export type Confidence = 'strong' | 'moderate' | 'weak';

/** strong: unlikely to be luck and both groups have 10+ rounds; moderate: suggestive; weak: could easily be luck. */
export function confidenceOf(a: Rate, b: Rate): Confidence {
  const p = twoPropP(a, b);
  const small = Math.min(a.n, b.n);
  if (p < 0.05 && small >= 10) return 'strong';
  if (p < 0.2 && small >= 6) return 'moderate';
  return 'weak';
}

/** "about 1 in 40": how often a gap at least this big would show up if the two groups were really the same. */
export function chanceWords(p: number): string {
  if (p >= 0.5) return 'a gap this size is common by luck alone';
  const n = Math.max(2, Math.round(1 / p));
  return n > 1000 ? 'a gap this size would almost never come from luck' : `a gap this size comes from luck about 1 time in ${n}`;
}

export function nearestSite(pos: XY | null | undefined, sites: Site[]): string | null {
  if (!pos || !sites.length) return null;
  let best = sites[0];
  let bestD = Infinity;
  for (const s of sites) {
    const d = Math.hypot(s.x - pos[0], s.y - pos[1]);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best.id;
}

// ---------------------------------------------------------------- after the plant

export interface PlantSiteStat {
  site: string;
  /** rounds with a plant on this site */
  rounds: number;
  /** of those, rounds the scouted team won */
  won: number;
  /** median seconds into the round of the plant */
  medianPlant: number;
}

/** Rounds with a plant, split by the site it went on. On defence "won" is a successful retake; on attack it is a held post-plant. */
export function plantSites(rounds: ScoutRound[], sites: Site[]): { planted: number; noPlant: Rate; bySite: PlantSiteStat[] } {
  const by = new Map<string, { rounds: number; won: number; times: number[] }>();
  let planted = 0;
  const noPlant: Rate = { hits: 0, n: 0 };
  for (const r of rounds) {
    const site = nearestSite(r.round.plant?.[2], sites);
    if (!r.round.plant || !site) {
      noPlant.n++;
      if (r.won) noPlant.hits++;
      continue;
    }
    planted++;
    const e = by.get(site) ?? { rounds: 0, won: 0, times: [] };
    e.rounds++;
    if (r.won) e.won++;
    e.times.push(r.round.plant[0]);
    by.set(site, e);
  }
  const bySite = [...by.entries()]
    .map(([site, e]) => ({ site, rounds: e.rounds, won: e.won, medianPlant: medianOf(e.times) }))
    .sort((a, b) => b.rounds - a.rounds);
  return { planted, noPlant, bySite };
}

function medianOf(v: number[]): number {
  if (!v.length) return 0;
  const s = v.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// ---------------------------------------------------------------- opening duels

export interface OpeningStats {
  /** rounds with at least one kill */
  rounds: number;
  /** the scouted team got the first kill */
  wonOpening: Rate;
  /** the scouted team lost the first kill */
  lostOpening: Rate;
  /** per scouted player: rounds they were the first death, and rounds the team still won */
  firstDeaths: { player: string; deaths: number; won: number }[];
  /** per scouted player: rounds they got the first kill */
  firstKills: { player: string; kills: number; won: number }[];
}

export function openings(rounds: ScoutRound[], teamId: string): OpeningStats {
  const wonOpening: Rate = { hits: 0, n: 0 };
  const lostOpening: Rate = { hits: 0, n: 0 };
  const deaths = new Map<string, { deaths: number; won: number }>();
  const kills = new Map<string, { kills: number; won: number }>();
  let n = 0;
  for (const r of rounds) {
    const ks = r.round.kills;
    if (!ks.length) continue;
    let first = ks[0];
    for (const k of ks) if (k[0] < first[0]) first = k;
    const [, killer, victim] = first;
    n++;
    const ours = r.round.players[killer]?.team === teamId;
    const bucket = ours ? wonOpening : lostOpening;
    bucket.n++;
    if (r.won) bucket.hits++;
    if (ours) {
      const e = kills.get(killer) ?? { kills: 0, won: 0 };
      e.kills++;
      if (r.won) e.won++;
      kills.set(killer, e);
    } else if (r.round.players[victim]?.team === teamId) {
      const e = deaths.get(victim) ?? { deaths: 0, won: 0 };
      e.deaths++;
      if (r.won) e.won++;
      deaths.set(victim, e);
    }
  }
  return {
    rounds: n,
    wonOpening,
    lostOpening,
    firstDeaths: [...deaths.entries()].map(([player, e]) => ({ player, ...e })).sort((a, b) => b.deaths - a.deaths),
    firstKills: [...kills.entries()].map(([player, e]) => ({ player, ...e })).sort((a, b) => b.kills - a.kills)
  };
}

// ---------------------------------------------------------------- Operator trades

/** Win rate in Operator rounds when an Operator holder died in the first `seconds`, against when none did. */
export function operatorEarlyDeath(op: OperatorProfile, rounds: ScoutRound[], teamId: string, seconds = 20): { died: Rate; survived: Rate } {
  const diedEarly = new Set(
    op.engagements.filter((e) => e.kind === 'death' && e.t <= seconds).map((e) => `${e.gameId}#${e.round}`)
  );
  const died: Rate = { hits: 0, n: 0 };
  const survived: Rate = { hits: 0, n: 0 };
  for (const r of rounds) {
    const hasOp = Object.values(r.round.players).some((p) => p.team === teamId && p.inv.includes('operator'));
    if (!hasOp) continue;
    const bucket = diedEarly.has(`${r.gameId}#${r.round.n}`) ? died : survived;
    bucket.n++;
    if (r.won) bucket.hits++;
  }
  return { died, survived };
}

// ---------------------------------------------------------------- a setup and the result

/** Win rate of the scouted team in rounds where the setup was used, against rounds the same agent was played without it. */
export function setupImpact(spot: UtilitySpot, rounds: ScoutRound[], teamId: string): { used: Rate; notUsed: Rate } {
  const usedKeys = new Set(spot.cluster.items.map((e) => `${e.gameId}#${e.round}`));
  const used: Rate = { hits: 0, n: 0 };
  const notUsed: Rate = { hits: 0, n: 0 };
  for (const r of rounds) {
    const hasAgent = Object.values(r.round.players).some((p) => p.team === teamId && p.agent === spot.agent);
    if (!hasAgent) continue;
    const bucket = usedKeys.has(`${r.gameId}#${r.round.n}`) ? used : notUsed;
    bucket.n++;
    if (r.won) bucket.hits++;
  }
  return { used, notUsed };
}
