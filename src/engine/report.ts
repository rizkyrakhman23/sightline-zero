// Plain-language findings and counter ideas, built only from the numbers the engine measured.

import type { Side, Site, XY } from '../data/types.ts';
import { abilityName, agentName } from './abilities.ts';
import {
  clockLabel,
  pct,
  strengthOf,
  type Finding,
  type OperatorProfile,
  type UtilitySpot
} from './scout.ts';

export interface PlaceContext {
  sites: Site[];
  spawn: Partial<Record<Side, XY>>;
  /** names the coach gave the sites, e.g. { S1: 'A' } */
  siteNames?: Record<string, string>;
}

const metres = (units: number) => Math.round(units / 100);

export function siteLabel(id: string, ctx: PlaceContext): string {
  const name = ctx.siteNames?.[id];
  return name ? `${name} site` : `site ${id}`;
}

/** Describes a spot relative to the bomb sites the data itself revealed. */
export function describePlace(x: number, y: number, ctx: PlaceContext): string {
  if (!ctx.sites.length) return `at (${x}, ${y})`;
  let best = ctx.sites[0];
  let bestD = Infinity;
  for (const s of ctx.sites) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  const label = siteLabel(best.id, ctx);
  if (bestD <= 600) return `on ${label}`;
  const atk = ctx.spawn.attacker;
  if (atk) {
    const towardAttack = Math.hypot(atk[0] - x, atk[1] - y) < Math.hypot(atk[0] - best.x, atk[1] - best.y);
    return `${metres(bestD)} m from ${label}, ${towardAttack ? 'on the attackers\' approach' : 'on the defenders\' side'}`;
  }
  return `${metres(bestD)} m from ${label}`;
}

/** True when the spot is more than 6 m from the nearest site and closer to the attackers' spawn than that site is. */
export function inFrontOfSite(x: number, y: number, ctx: PlaceContext): boolean {
  const atk = ctx.spawn.attacker;
  if (!atk || !ctx.sites.length) return false;
  const site = ctx.sites.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b));
  if (Math.hypot(site.x - x, site.y - y) <= 600) return false;
  return Math.hypot(atk[0] - x, atk[1] - y) < Math.hypot(atk[0] - site.x, atk[1] - site.y);
}

const sideWord =(side: Side | undefined) => (side === 'defender' ? 'defence' : side === 'attacker' ? 'attack' : '');

export function utilityFindings(
  team: string,
  map: string,
  side: Side | undefined,
  spots: UtilitySpot[],
  ctx: PlaceContext,
  playerName: (id: string) => string,
  limit = 6
): Finding[] {
  return spots.slice(0, limit).map((s) => {
    const where = describePlace(s.cluster.x, s.cluster.y, ctx);
    const main = Object.entries(s.players).sort((a, b) => b[1] - a[1])[0];
    const timing =
      s.medianT < 0
        ? 'set during the buy phase'
        : s.medianT >= 100 ? `usually ${Math.round(s.medianT)} s into the round, after the plant` : `usually ${Math.round(s.medianT)} s into the round (${clockLabel(s.medianT)})`;
    const counter =
      s.share >= 0.4
        ? s.medianT < 5
          ? `Expect it before the round starts. Clear or bait ${abilityName(s.ability)} ${where} with a drone or a util trade before committing, or hit another site.`
          : s.medianT >= 100 ? 'It goes down after the plant, so expect it in the retake or post-plant.' : `It goes down around ${clockLabel(s.medianT)}. Contesting that spot before then denies the setup.`
        : undefined;
    return {
      headline: `On ${titleCase(map)}${sideWord(side) ? ` ${sideWord(side)}` : ''}, ${team} put ${agentName(s.agent)}'s ${abilityName(s.ability)} ${where} in ${pct(s.share)} of the rounds they played ${agentName(s.agent)}.`,
      evidence: `${s.cluster.rounds} of ${s.agentRounds} rounds, within ${metres(s.cluster.radius)} m, ${timing}. Mostly ${playerName(main[0])} (${main[1]}). Rounds won when used: ${pct(s.winRate)}.`,
      counter,
      strength: strengthOf(s.cluster.rounds, s.agentRounds)
    };
  });
}

export function operatorFindings(
  team: string,
  map: string,
  side: Side | undefined,
  op: OperatorProfile,
  ctx: PlaceContext,
  playerName: (id: string) => string
): Finding[] {
  const out: Finding[] = [];
  if (!op.rounds) return out;
  const holders = Object.entries(op.holders).sort((a, b) => b[1] - a[1]);
  out.push({
    headline: `${team} had an Operator in ${pct(op.buyRate)} of ${sideWord(side) || 'all'} rounds on ${titleCase(map)}.`,
    evidence:
      `${op.roundsWithOp} of ${op.rounds} rounds. ` +
      op.byEconomy
        .filter((b) => b.rounds)
        .map((b) => `${b.label}: ${b.withOp}/${b.rounds}`)
        .join(' · ') +
      (holders.length ? `. Holders: ${holders.map(([p, n]) => `${playerName(p)} ${n}`).join(', ')}.` : '.'),
    strength: strengthOf(op.roundsWithOp, op.rounds)
  });
  if (holders.length) {
    const [mainId, mainRounds] = holders[0];
    const mine = op.engagements.filter((e) => e.player === mainId);
    if (mine.length >= 3) {
      const early = mine.filter((e) => e.t <= 20).length;
      const mid = mine.filter((e) => e.t > 20 && e.t <= 40).length;
      const late = mine.length - early - mid;
      // Positions come from Operator kills only: a death of the holder may happen after a weapon swap.
      const kills = mine.filter((e) => e.kind === 'kill');
      const ahead =
        side === 'defender' && kills.length >= 3 && ctx.sites.length && ctx.spawn.attacker
          ? kills.filter((e) => inFrontOfSite(e.pos[0], e.pos[1], ctx)).length / kills.length
          : null;
      const spot = op.spots.find((c) => c.items.some((e) => e.player === mainId));
      const where = spot ? describePlace(spot.x, spot.y, ctx) : 'across the map';
      const style = ahead === null ? '' : ahead >= 0.5 ? ': an aggressive, forward Operator' : ahead <= 0.25 ? ': an Operator that plays on or behind the site' : '';
      let counter: string | undefined;
      if (early / mine.length >= 0.5) {
        counter = `Their Operator fights early. Flash or drone ${where} before the first peek instead of dry-swinging into it.`;
      } else if (late / mine.length >= 0.5 && (ahead === null || ahead < 0.5)) {
        counter = 'Their Operator fights late in the round. Take early space and make them rotate before they settle.';
      }
      out.push({
        headline: `${team}'s main Operator, ${playerName(mainId)}, fights ${where}: ${pct(early / mine.length)} of their Operator fights come in the first 20 s, ${pct(mid / mine.length)} between 20 and 40 s and ${pct(late / mine.length)} later.`,
        evidence:
          `${mine.length} Operator fights (${kills.length} kills with it, ${mine.length - kills.length} deaths while holding it) over ${mainRounds} rounds holding it.` +
          (ahead !== null ? ` ${pct(ahead)} of the Operator kills came more than 6 m in front of a site, on the attackers' approach${style}.` : ''),
        counter,
        strength: strengthOf(Math.max(early, mid, late), mine.length)
      });
    }
  }
  if (op.handoffs >= 3 && holders.length > 1) {
    out.push({
      headline: `The Operator moves between players: the main holder changed ${op.handoffs} times between Operator rounds.`,
      evidence: holders.map(([p, n]) => `${playerName(p)}: ${n} rounds`).join(', ') + '.',
      strength: 'moderate'
    });
  }
  return out;
}

export function titleCase(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
