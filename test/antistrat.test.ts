// Anti-strat, predictability and match-prep math on a tiny hand-made fixture. NOT GRID data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Round, ScoutRound, Site } from '../src/data/types.ts';
import { chanceWords, confidenceOf, openings, plantSites, twoPropP } from '../src/engine/antistrat.ts';
import { antiStratFindings } from '../src/engine/report.ts';
import { operatorProfile } from '../src/engine/scout.ts';
import { habits, percentile } from '../src/engine/predictability.ts';
import { vodList } from '../src/engine/matchprep.ts';

const T = 'team-a';
const O = 'team-b';
const SITES: Site[] = [
  { id: 'S1', x: 0, y: 5000, plants: 10 },
  { id: 'S2', x: 8000, y: 5000, plants: 10 }
];
const ctx = { sites: SITES, spawn: { attacker: [4000, 10000] as [number, number], defender: [4000, 0] as [number, number] } };

let gameNo = 0;
function sr(opts: { n?: number; side?: 'attacker' | 'defender'; win: boolean; plantAt?: [number, number] | null; plantT?: number; firstKiller?: string; firstVictim?: string; series?: string }): ScoutRound {
  const side = opts.side ?? 'defender';
  const round: Round = {
    n: opts.n ?? 5,
    t0: 0,
    t1: 1_000_000 + gameNo * 1000,
    t2: 0,
    winner: opts.win ? T : O,
    winType: 'opponentEliminated',
    sides: { [T]: side, [O]: side === 'defender' ? 'attacker' : 'defender' },
    loadout: { [T]: 22000, [O]: 22000 },
    players: {
      a1: { team: T, agent: 'jett', inv: ['vandal'], spawn: null },
      a2: { team: T, agent: 'sova', inv: ['vandal'], spawn: null },
      b1: { team: O, agent: 'raze', inv: ['vandal'], spawn: null }
    },
    plant: opts.plantAt ? [opts.plantT ?? 60, 'b1', opts.plantAt] : null,
    kills: opts.firstKiller ? [[10, opts.firstKiller, opts.firstVictim!, 'vandal', null, null], [30, 'b1', 'a2', 'vandal', null, null]] : [],
    casts: []
  };
  gameNo++;
  return { seriesId: opts.series ?? 's1', event: 'e', date: '2026-01-01', gameId: `g${gameNo}`, map: 'lotus', opponent: O, side, won: opts.win, round };
}

const times = <X>(k: number, f: (i: number) => X) => Array.from({ length: k }, (_, i) => f(i));

test('two-proportion p-value: equal rates are luck, a 10-0 split is not', () => {
  assert.equal(twoPropP({ hits: 5, n: 10 }, { hits: 5, n: 10 }), 1);
  assert.ok(twoPropP({ hits: 10, n: 10 }, { hits: 0, n: 10 }) < 0.001);
  assert.equal(confidenceOf({ hits: 10, n: 10 }, { hits: 0, n: 10 }), 'strong');
  assert.equal(confidenceOf({ hits: 2, n: 3 }, { hits: 0, n: 3 }), 'weak');
  assert.match(chanceWords(0.04), /1 time in 25/);
  assert.match(chanceWords(0.7), /common by luck/);
});

test('plant sites: plants are split by nearest site, rounds without a plant are kept apart', () => {
  const rounds = [sr({ win: false, plantAt: [100, 5100] }), sr({ win: true, plantAt: [7900, 4900] }), sr({ win: true, plantAt: null })];
  const p = plantSites(rounds, SITES);
  assert.equal(p.planted, 2);
  assert.deepEqual(p.noPlant, { hits: 1, n: 1 });
  assert.deepEqual(p.bySite.map((s) => [s.site, s.rounds, s.won]).sort(), [['S1', 1, 0], ['S2', 1, 1]]);
});

test('openings: the earliest kill decides who won the opening and who died first', () => {
  const rounds = [sr({ win: true, firstKiller: 'a1', firstVictim: 'b1' }), sr({ win: false, firstKiller: 'b1', firstVictim: 'a2' }), sr({ win: false, firstKiller: 'b1', firstVictim: 'a2' })];
  const o = openings(rounds, T);
  assert.deepEqual(o.wonOpening, { hits: 1, n: 1 });
  assert.deepEqual(o.lostOpening, { hits: 0, n: 2 });
  assert.deepEqual(o.firstDeaths, [{ player: 'a2', deaths: 2, won: 0 }]);
  assert.deepEqual(o.firstKills, [{ player: 'a1', kills: 1, won: 1 }]);
});

test('anti-strat: a retake that keeps failing on one site becomes a finding with both counts', () => {
  const rounds = [
    ...times(12, (i) => sr({ win: i < 2, plantAt: [0, 5000] })),
    ...times(12, (i) => sr({ win: i < 9, plantAt: [8000, 5000] }))
  ];
  const f = antiStratFindings('Team A', 'defender', rounds, T, operatorProfile(rounds, T), [], ctx, (id) => id);
  const retake = f.find((x) => x.headline.includes('retakes break'));
  assert.ok(retake, 'retake finding written');
  assert.match(retake!.headline, /site S1: after a plant there they won 2 of 12 \(17%\), against 9 of 12 \(75%\) on site S2/);
  assert.equal(retake!.strength, 'strong');
});

test('anti-strat: no finding when the two groups are too small to compare', () => {
  const rounds = [sr({ win: false, plantAt: [0, 5000] }), sr({ win: true, plantAt: [8000, 5000] })];
  assert.deepEqual(antiStratFindings('Team A', 'defender', rounds, T, operatorProfile(rounds, T), [], ctx, (id) => id), []);
});

test('anti-strat: a first death is compared with a teammate dying first, not with every other round', () => {
  const rounds = [
    ...times(10, (i) => sr({ win: i < 1, firstKiller: 'b1', firstVictim: 'a1' })),
    ...times(10, (i) => sr({ win: i < 6, firstKiller: 'b1', firstVictim: 'a2' })),
    ...times(10, () => sr({ win: true, firstKiller: 'a1', firstVictim: 'b1' }))
  ];
  const f = antiStratFindings('Team A', undefined, rounds, T, operatorProfile(rounds, T), [], ctx, (id) => id);
  const fd = f.find((x) => x.headline.startsWith('When a1 dies first'));
  assert.ok(fd);
  assert.match(fd!.headline, /won 1 of 10 \(10%\); when a teammate dies first, 6 of 10 \(60%\)/);
});

test('predictability: plant-site habit and league percentile', () => {
  const rounds = times(14, (i) => sr({ side: 'attacker', win: true, plantAt: i < 11 ? [0, 5000] : [8000, 5000] }));
  const h = habits(rounds, T, 'attacker', ctx, operatorProfile(rounds, T), [], (id) => id).find((x) => x.id === 'plant-site');
  assert.ok(h);
  assert.equal(h!.n, 14);
  assert.equal(h!.detail, '11 of 14 plants on site S1');
  assert.equal(percentile(0.8, [0.2, 0.4, 0.5, 0.6, 0.9]), 0.8);
  assert.equal(percentile(0.8, [0.5, 0.6]), null, 'fewer than 5 teams: no comparison');
});

test('rounds to watch: one per match before a second from the same match', () => {
  const ev = (series: string, at: number, round: number) => ({
    seriesId: series, gameId: series + 'g', map: 'lotus', date: '2026-01-02T20:00:00Z', event: 'e', opponent: O,
    side: 'defender' as const, round, t: 10, at, player: 'a1', won: true, pos: [0, 0] as [number, number], why: 'setup'
  });
  const list = vodList([ev('s1', 900, 1), ev('s1', 800, 2), ev('s1', 700, 3), ev('s2', 100, 4)], (id) => id, 3);
  assert.deepEqual(list.map((v) => v.round), [1, 2, 4]);
  assert.ok(list.some((v) => v.round === 4), 'the older match is not crowded out');
  assert.equal(list[0].date, '2026-01-02');
});
