// One-click match prep: the opponent's most played maps, what they do on each side, how they
// have lost, and the habits of our own team that they could read the same way.

import type { DataIndex, SeriesFile, Side } from '../data/types.ts';
import { collectRounds, operatorProfile, utilitySpots, type Evidence, type Finding } from './scout.ts';
import { antiStratFindings, operatorFindings, titleCase, utilityFindings, type PlaceContext } from './report.ts';
import { habits, medianOf, percentile, type Baselines, type Habit } from './predictability.ts';
import { abilityName } from './abilities.ts';

export interface HabitView extends Habit {
  side: Side;
  percentile: number | null;
  leagueMedian: number | null;
  leagueTeams: number;
}

export interface VodPointer {
  date: string;
  event: string;
  opponent: string;
  map: string;
  round: number;
  side: Side;
  /** UTC wall time of the moment, ms; left out of the public demo */
  at?: number;
  why: string;
}

export interface SidePrep {
  rounds: number;
  utility: Finding[];
  operator: Finding[];
  counters: Finding[];
  habits: HabitView[];
}

export interface MapPrep {
  map: string;
  games: number;
  defence: SidePrep;
  attack: SidePrep;
  /** our own habits on this map that stand out against the league */
  ours: HabitView[];
  oursRounds: number;
  vod: VodPointer[];
}

export interface MatchPrepModel {
  us: string;
  them: string;
  rounds: number;
  matches: number;
  maps: MapPrep[];
}

/** A habit is worth flagging when it is more predictable than this share of league teams. */
export const STANDS_OUT = 0.75;

export function habitViews(
  list: Habit[],
  side: Side,
  map: string,
  baselines: Baselines | null
): HabitView[] {
  return list.map((h) => {
    const league = baselines?.[map]?.[side]?.[h.id];
    return { ...h, side, percentile: percentile(h.value, league), leagueMedian: medianOf(league), leagueTeams: league?.length ?? 0 };
  });
}

export function buildMatchPrep(opts: {
  index: DataIndex;
  themId: string;
  usId: string;
  them: SeriesFile[];
  us: SeriesFile[];
  baselines: Baselines | null;
  siteNames: Record<string, Record<string, string>>;
  teamName: (id: string) => string;
  playerName: (id: string) => string;
  games?: Set<string>;
  maps?: number;
}): MatchPrepModel {
  const { index, themId, usId, baselines, teamName, playerName } = opts;
  const themName = teamName(themId);
  const count: Record<string, number> = {};
  const themMatches = opts.them.filter((s) => !opts.games || s.games.some((g) => opts.games!.has(g.id)));
  for (const s of themMatches) {
    for (const g of s.games) {
      if (opts.games && !opts.games.has(g.id)) continue;
      count[g.map] = (count[g.map] ?? 0) + 1;
    }
  }
  const top = Object.entries(count)
    .filter(([m]) => index.maps[m])
    .sort((a, b) => b[1] - a[1])
    .slice(0, opts.maps ?? 3);

  let rounds = 0;
  const maps: MapPrep[] = top.map(([map, games]) => {
    const info = index.maps[map];
    const ctx: PlaceContext = { sites: info.sites, spawn: info.spawn, siteNames: opts.siteNames[map] ?? {} };
    const side = (s: Side): SidePrep & { evidence: (Evidence & { why: string })[] } => {
      const r = collectRounds(themMatches, themId, { map, side: s, games: opts.games });
      rounds += r.length;
      const op = operatorProfile(r, themId);
      const placeable = utilitySpots(r, themId, { categories: ['placeable'] });
      const counters = antiStratFindings(themName, s, r, themId, op, placeable, ctx, playerName).filter((f) => f.strength !== 'weak');
      const main = Object.entries(op.holders).sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        rounds: r.length,
        utility: s === 'defender' ? utilityFindings(themName, map, s, placeable, ctx, playerName, 3) : [],
        operator: operatorFindings(themName, map, s, op, ctx, playerName).slice(0, 2),
        counters: counters.slice(0, 3),
        habits: habitViews(habits(r, themId, s, ctx, op, placeable, playerName), s, map, baselines),
        evidence: [
          ...(placeable[0]?.cluster.items ?? []).map((e) => ({ ...e, why: `${abilityName(placeable[0].ability)} setup` })),
          ...op.engagements.filter((e) => e.player === main && e.kind === 'kill').map((e) => ({ ...e, why: 'Operator angle' }))
        ]
      };
    };
    const { evidence: defEvidence, ...defence } = side('defender');
    const { evidence: atkEvidence, ...attack } = side('attacker');

    const ours: HabitView[] = [];
    let oursRounds = 0;
    for (const s of ['defender', 'attacker'] as Side[]) {
      const r = collectRounds(opts.us, usId, { map, side: s, games: opts.games });
      oursRounds += r.length;
      if (r.length < 12) continue;
      const op = operatorProfile(r, usId);
      const placeable = utilitySpots(r, usId, { categories: ['placeable'] });
      ours.push(...habitViews(habits(r, usId, s, ctx, op, placeable, playerName), s, map, baselines).filter((h) => (h.percentile ?? 0) >= STANDS_OUT));
    }

    return { map, games, defence, attack, ours, oursRounds, vod: vodList([...defEvidence, ...atkEvidence], teamName) };
  });

  return { us: teamName(usId), them: themName, rounds, matches: themMatches.length, maps };
}

/** The most recent moments behind the top findings: newest first, one per match before a second from the same match. */
export function vodList(items: (Evidence & { why: string })[], teamName: (id: string) => string, limit = 5): VodPointer[] {
  const sorted = items.slice().sort((a, b) => b.at - a.at);
  const rounds = new Set<string>();
  const picked: (Evidence & { why: string })[] = [];
  for (const pass of [0, 1]) {
    const matches = new Set(picked.map((e) => e.seriesId));
    for (const e of sorted) {
      if (picked.length >= limit) break;
      const key = `${e.gameId}#${e.round}`;
      if (rounds.has(key) || (pass === 0 && matches.has(e.seriesId))) continue;
      rounds.add(key);
      matches.add(e.seriesId);
      picked.push(e);
    }
  }
  return picked
    .sort((a, b) => b.at - a.at)
    .map((e) => ({ date: e.date.slice(0, 10), event: e.event, opponent: teamName(e.opponent), map: e.map, round: e.round, side: e.side, at: e.at, why: e.why }));
}

export function matchPrepMarkdown(m: MatchPrepModel): string {
  const line = (f: Finding) => `- **${f.headline}** ${f.evidence}${f.counter ? `\n  - Counter: ${f.counter}` : ''}`;
  const habit = (h: HabitView) =>
    `- ${h.label} (${h.side === 'defender' ? 'defence' : 'attack'}): ${Math.round(h.value * 100)}%, ${h.detail}` +
    (h.percentile !== null ? `. More predictable than ${Math.round(h.percentile * 100)}% of ${h.leagueTeams} teams.` : '.');
  const parts = [`# Match prep: ${m.us} vs ${m.them}`, `${m.rounds} rounds of ${m.them} from ${m.matches} matches. Source: official GRID data.`];
  for (const p of m.maps) {
    parts.push(`\n## ${titleCase(p.map)} (${p.games} maps played)`);
    parts.push(`### ${m.them} on defence (${p.defence.rounds} rounds)`, ...p.defence.utility.map(line), ...p.defence.operator.map(line));
    parts.push(`### How to beat them: when we attack`, ...p.defence.counters.map(line));
    parts.push(`### How to beat them: when we defend`, ...p.attack.counters.map(line));
    const theirs = [...p.defence.habits, ...p.attack.habits].filter((h) => (h.percentile ?? 0) >= STANDS_OUT);
    if (theirs.length) parts.push(`### Their predictable habits`, ...theirs.map(habit));
    if (p.ours.length) parts.push(`### Our habits they can read`, ...p.ours.map(habit));
    if (p.vod.length) parts.push(`### Rounds to watch`, ...p.vod.map((v) => `- ${v.date} vs ${v.opponent}, round ${v.round}: ${v.why}`));
  }
  return parts.join('\n');
}
