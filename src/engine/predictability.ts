// Predictability: the habits an opponent's analyst would find first, each measured the same way
// for every team in the data, so a team's number can be put next to the league's.

import type { ScoutRound, Side } from '../data/types.ts';
import { nearestSite, openings } from './antistrat.ts';
import type { PlaceContext } from './report.ts';
import { siteLabel } from './report.ts';
import { abilityName, agentName } from './abilities.ts';
import { PISTOL_ROUNDS, type OperatorProfile, type UtilitySpot } from './scout.ts';

export type HabitId = 'plant-site' | 'pistol-plant' | 'plant-time' | 'setup' | 'op-holder' | 'first-duel';

export interface Habit {
  id: HabitId;
  /** what is measured, the same words for every team */
  label: string;
  /** 0..1, higher is easier to predict */
  value: number;
  /** how many rounds or events the value rests on */
  n: number;
  /** the team-specific fact, e.g. "41 of 55 plants on site S3" */
  detail: string;
}

/** Minimum events before a habit is reported at all. */
export const HABIT_MIN_N: Record<HabitId, number> = {
  'plant-site': 12,
  'pistol-plant': 4,
  'plant-time': 12,
  setup: 12,
  'op-holder': 8,
  'first-duel': 20
};

export const HABIT_LABEL: Record<HabitId, string> = {
  'plant-site': 'Plants go to the same site',
  'pistol-plant': 'Pistol-round plants go to the same site',
  'plant-time': 'Plants come at the same time (within 10 s of the usual)',
  setup: 'The top placeable setup is repeated',
  'op-holder': 'The same player holds the Operator',
  'first-duel': 'The same player is in the first duel'
};

function top<K>(counts: Map<K, number>): [K, number] | null {
  let best: [K, number] | null = null;
  for (const e of counts) if (!best || e[1] > best[1]) best = e;
  return best;
}

export function habits(
  rounds: ScoutRound[],
  teamId: string,
  side: Side | undefined,
  ctx: PlaceContext,
  op: OperatorProfile,
  placeable: UtilitySpot[],
  playerName: (id: string) => string
): Habit[] {
  const out: Habit[] = [];
  const add = (h: Habit) => {
    if (h.n >= HABIT_MIN_N[h.id]) out.push(h);
  };

  if (side === 'attacker' && ctx.sites.length) {
    for (const [id, pick] of [
      ['plant-site', rounds],
      ['pistol-plant', rounds.filter((r) => PISTOL_ROUNDS.includes(r.round.n))]
    ] as const) {
      const counts = new Map<string, number>();
      for (const r of pick) {
        const s = nearestSite(r.round.plant?.[2], ctx.sites);
        if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
      }
      const n = [...counts.values()].reduce((a, b) => a + b, 0);
      const t = top(counts);
      if (t) add({ id, label: HABIT_LABEL[id], value: t[1] / n, n, detail: `${t[1]} of ${n} plants on ${siteLabel(t[0], ctx)}` });
    }
    const times = rounds.filter((r) => r.round.plant).map((r) => r.round.plant![0]).sort((a, b) => a - b);
    if (times.length) {
      const med = times[Math.floor(times.length / 2)];
      const near = times.filter((t) => Math.abs(t - med) <= 10).length;
      add({
        id: 'plant-time',
        label: HABIT_LABEL['plant-time'],
        value: near / times.length,
        n: times.length,
        detail: `${near} of ${times.length} plants within 10 s of the usual ${Math.round(med)} s into the round`
      });
    }
  }

  if (side === 'defender' && placeable.length) {
    const s = placeable[0];
    add({
      id: 'setup',
      label: HABIT_LABEL.setup,
      value: s.share,
      n: s.agentRounds,
      detail: `${agentName(s.agent)}'s ${abilityName(s.ability)} in the same spot in ${s.cluster.rounds} of ${s.agentRounds} rounds`
    });
  }

  const holders = Object.entries(op.holders).sort((a, b) => b[1] - a[1]);
  if (holders.length) {
    add({
      id: 'op-holder',
      label: HABIT_LABEL['op-holder'],
      value: holders[0][1] / op.roundsWithOp,
      n: op.roundsWithOp,
      detail: `${playerName(holders[0][0])} held it in ${holders[0][1]} of ${op.roundsWithOp} Operator rounds`
    });
  }

  const o = openings(rounds, teamId);
  const inDuel = new Map<string, number>();
  for (const k of o.firstKills) inDuel.set(k.player, (inDuel.get(k.player) ?? 0) + k.kills);
  for (const d of o.firstDeaths) inDuel.set(d.player, (inDuel.get(d.player) ?? 0) + d.deaths);
  const t = top(inDuel);
  if (t) {
    add({
      id: 'first-duel',
      label: HABIT_LABEL['first-duel'],
      value: t[1] / o.rounds,
      n: o.rounds,
      detail: `${playerName(t[0])} got or gave the first kill in ${t[1]} of ${o.rounds} rounds`
    });
  }
  return out;
}

/** League values per map and side: what every team with enough rounds scores on each habit. */
export type Baselines = Record<string, Partial<Record<Side, Partial<Record<HabitId, number[]>>>>>;

/** Share of league teams with a lower value: 0.9 means more predictable than 90% of teams. */
export function percentile(value: number, league: number[] | undefined): number | null {
  if (!league || league.length < 5) return null;
  const below = league.filter((v) => v < value).length;
  const equal = league.filter((v) => v === value).length;
  return (below + equal / 2) / league.length;
}

export function medianOf(v: number[] | undefined): number | null {
  if (!v?.length) return null;
  const s = v.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
