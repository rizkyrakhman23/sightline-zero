// Unit tests with a tiny hand-made fixture. The fixture is NOT GRID data; it only exercises the math.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DataIndex, Round, SeriesFile } from '../src/data/types.ts';
import {
  agentsPlayed,
  clockLabel,
  clusterEvidence,
  collectRounds,
  operatorProfile,
  utilitySpots,
  type Evidence
} from '../src/engine/scout.ts';
import { describePlace, operatorFindings, utilityFindings } from '../src/engine/report.ts';
import { abilityName, castSpotIsPlacement } from '../src/engine/abilities.ts';
import { evidenceToCsv } from '../src/engine/evidenceCsv.ts';
import { gamesFromPatch, gamesOnPatches, patchesOf } from '../src/engine/patches.ts';

const T = 'team-a';
const O = 'team-b';

function round(n: number, opts: { op?: boolean; wire?: [number, number] | null; win?: boolean; side?: 'attacker' | 'defender' }): Round {
  const side = opts.side ?? 'defender';
  const other = side === 'defender' ? 'attacker' : 'defender';
  const players: Round['players'] = {
    a1: { team: T, agent: 'cypher', inv: ['ghost'], spawn: side === 'defender' ? [0, 0] : [10000, 0] },
    a2: { team: T, agent: 'jett', inv: opts.op ? ['operator'] : ['vandal'], spawn: side === 'defender' ? [0, 100] : [10000, 100] },
    b1: { team: O, agent: 'sova', inv: ['vandal'], spawn: side === 'defender' ? [10000, 0] : [0, 0] }
  };
  const casts: Round['casts'] = [];
  if (opts.wire) casts.push([-5, 'a1', 'trapwire', opts.wire, 90, 's']);
  casts.push([3, 'a1', 'spycam', [8000, 8000], 0, 's']);
  const kills: Round['kills'] = opts.op ? [[12, 'a2', 'b1', 'operator', [3000, 0], [6000, 0]]] : [];
  return {
    n, t0: 0, t1: 1_000_000 + n * 100_000, t2: 0,
    winner: opts.win ? T : O, winType: 'opponentEliminated',
    sides: { [T]: side, [O]: other },
    loadout: { [T]: opts.op ? 22000 : 8000, [O]: 20000 },
    players, plant: null, kills, casts
  };
}

const fixture: SeriesFile = {
  series_id: 's1', event: 'Fixture Cup', stage: 'Groups', date: '2026-01-01T00:00:00Z',
  teams: { [T]: 'Team A', [O]: 'Team B' },
  players: { a1: 'Wire', a2: 'Scope', b1: 'Other' },
  games: [{
    id: 'g1', map: 'lotus',
    rounds: [
      round(1, { wire: [1000, 1000], win: true }),
      round(2, { wire: [1050, 980], op: true }),
      round(3, { wire: [990, 1040], op: true, win: true }),
      round(4, { wire: [5000, 5000] }),
      round(5, { wire: null, side: 'attacker' })
    ]
  }]
};

const patchFixture: DataIndex = {
  series: [{
    id: 'patch-series', event: 'Fixture Cup', stage: 'Groups', date: '2026-01-01T00:00:00Z',
    teams: { [T]: 'Team A', [O]: 'Team B' },
    games: [
      { id: 'patch-9', map: 'lotus', patch: '12.9', rounds: 5, teams: [T, O], score: {} },
      { id: 'patch-11', map: 'lotus', patch: '12.11', rounds: 5, teams: [T, O], score: {} },
      { id: 'patch-null', map: 'lotus', patch: null, rounds: 5, teams: [T], score: {} },
      { id: 'opponent-patch', map: 'lotus', patch: '13.1', rounds: 5, teams: [O], score: {} }
    ]
  }],
  teams: [],
  players: {},
  abilities: {},
  maps: {}
};

test('collectRounds keeps the scouted side and opponent', () => {
  const all = collectRounds([fixture], T);
  assert.equal(all.length, 5);
  const def = collectRounds([fixture], T, { side: 'defender' });
  assert.equal(def.length, 4);
  assert.equal(def[0].opponent, O);
  assert.equal(collectRounds([fixture], T, { map: 'pearl' }).length, 0);
  const pistol = collectRounds([fixture], T, { rounds: [1] });
  assert.equal(pistol.length, 1);
  assert.equal(pistol[0].round.n, 1);
  const secondGame = { ...fixture.games[0], id: 'g2' };
  const twoGames = { ...fixture, games: [fixture.games[0], secondGame] };
  assert.equal(collectRounds([twoGames], T).length, 10);
  assert.equal(collectRounds([twoGames], T, { games: new Set(['g1']) }).length, 5);
  assert.equal(collectRounds([twoGames], T, { games: new Set() }).length, 0);
});

test('agent filters require every selected teammate agent and count each agent once per round', () => {
  const rounds = fixture.games[0].rounds.map((r) => ({ ...r, players: { ...r.players } }));
  rounds[1].players.a2 = { ...rounds[1].players.a2, agent: null };
  rounds[2].players.a2 = { ...rounds[2].players.a2, agent: 'cypher' };
  rounds[3].players.a1 = { ...rounds[3].players.a1, agent: 'viper' };
  rounds[3].players.b1 = { ...rounds[3].players.b1, agent: 'cypher' };
  const lineups = { ...fixture, games: [{ ...fixture.games[0], rounds }] };

  assert.deepEqual(collectRounds([lineups], T, { agents: ['cypher'] }).map((r) => r.round.n), [1, 2, 3, 5]);
  assert.deepEqual(collectRounds([lineups], T, { agents: ['cypher', 'jett'] }).map((r) => r.round.n), [1, 5]);
  assert.equal(collectRounds([lineups], T, { agents: ['cypher', 'viper'] }).length, 0);
  assert.equal(collectRounds([lineups], T, { agents: ['cypher', 'sova'] }).length, 0);
  assert.equal(collectRounds([lineups], T, { agents: [] }).length, 5);
  assert.deepEqual(agentsPlayed(collectRounds([lineups], T), T), [
    { agent: 'cypher', rounds: 4 },
    { agent: 'jett', rounds: 3 },
    { agent: 'viper', rounds: 1 }
  ]);
});

test('patch helpers count team games and sort numeric versions newest first', () => {
  assert.deepEqual(patchesOf(patchFixture, T), [
    { patch: '12.11', games: 1 },
    { patch: '12.9', games: 1 }
  ]);
  assert.deepEqual([...gamesOnPatches(patchFixture, ['12.11'])], ['patch-11']);
  assert.deepEqual([...gamesOnPatches(patchFixture, [])], []);
  // 'and newer' counts every team's games, including a patch team A never played (13.1)
  assert.deepEqual([...gamesFromPatch(patchFixture, '12.11')].sort(), ['opponent-patch', 'patch-11']);
});

test('evidence exports as escaped CSV with displayed names and times', () => {
  const item: Evidence = {
    seriesId: 's', gameId: 'g', map: 'lotus', date: '2026-01-01T00:00:00Z', event: 'Fixture Cup',
    opponent: O, side: 'defender', round: 1, t: -3, at: 0, player: 'a1', won: true, pos: [0, 0]
  };
  const csv = evidenceToCsv([item], () => 'Team, "B"', () => 'Wire\nPlayer');
  assert.equal(csv, 'date,opponent,map,round,side,round clock,player,UTC time,result\n2026-01-01,"Team, ""B""",lotus,1,defender,buy phase,"Wire\nPlayer",00:00:00,won');
});

test('a trapwire set at the same spot in 3 of 4 defence rounds is a 75% tendency', () => {
  const def = collectRounds([fixture], T, { side: 'defender' });
  const spots = utilitySpots(def, T, { minRounds: 2 });
  const wire = spots.find((s) => s.ability === 'trapwire');
  assert.ok(wire, 'trapwire cluster found');
  assert.equal(wire.cluster.rounds, 3);
  assert.equal(wire.agentRounds, 4);
  assert.equal(wire.share, 0.75);
  assert.equal(wire.medianT, -5);
  assert.ok(Math.abs(wire.cluster.x - 1013) <= 1 && Math.abs(wire.cluster.y - 1007) <= 1);
  // The lone wire at (5000, 5000) is below minRounds and must not become a spot.
  assert.equal(spots.filter((s) => s.ability === 'trapwire').length, 1);
});

test('clustering counts distinct rounds, not casts', () => {
  const e = (round: number, x: number): Evidence => ({
    seriesId: 's', gameId: 'g', map: 'm', date: '', event: '', opponent: '', side: 'defender',
    round, t: 1, at: 0, player: 'p', won: false, pos: [x, 0]
  });
  const c = clusterEvidence([e(1, 0), e(1, 10), e(1, 20), e(2, 5)], 100, 2);
  assert.equal(c.length, 1);
  assert.equal(c[0].rounds, 2);
  assert.equal(c[0].items.length, 4);
});

test('operator profile: buy rate, holder, economy split, time window and push', () => {
  const def = collectRounds([fixture], T, { side: 'defender' });
  const op = operatorProfile(def, T);
  assert.equal(op.rounds, 4);
  assert.equal(op.roundsWithOp, 2);
  assert.equal(op.buyRate, 0.5);
  assert.deepEqual(op.holders, { a2: 2 });
  assert.equal(op.byEconomy.find((b) => b.label.startsWith('Full'))?.withOp, 2);
  assert.equal(op.engagements.length, 2);
  assert.equal(op.windows[0].count, 2);
  // Kill at x=3000 between own spawn (x~0) and enemy spawn (x=10000): about 30% of the way.
  assert.ok(Math.abs((op.engagements[0].push ?? 0) - 0.3) < 0.01);
});

test('findings carry the sample size and say where, using the sites from the data', () => {
  const def = collectRounds([fixture], T, { side: 'defender' });
  const ctx = { sites: [{ id: 'S1', x: 1000, y: 1200, plants: 10 }], spawn: { attacker: [10000, 0] as [number, number] }, siteNames: { S1: 'A' } };
  const f = utilityFindings('Team A', 'lotus', 'defender', utilitySpots(def, T, { minRounds: 2 }), ctx, (id) => fixture.players[id]);
  const wire = f.find((x) => x.headline.includes('Trapwire'));
  assert.ok(wire);
  assert.match(wire.headline, /On Lotus defence, Team A put Cypher's Trapwire on A site in 75% of the rounds they played Cypher/);
  assert.match(wire.evidence, /3 of 4 rounds/);
  assert.match(wire.evidence, /set during the buy phase/);
  const o = operatorFindings('Team A', 'lotus', 'defender', operatorProfile(def, T), ctx, (id) => fixture.players[id]);
  assert.match(o[0].headline, /Operator in 50% of defence rounds/);
  assert.equal(describePlace(5000, 5000, { sites: [], spawn: {} }), 'at (5000, 5000)');
});

test('helpers', () => {
  assert.equal(clockLabel(-3), 'buy phase');
  assert.equal(clockLabel(23), '1:17 on the round clock');
  assert.equal(abilityName('dark-cover'), 'Dark Cover');
  assert.ok(castSpotIsPlacement('trapwire'));
  assert.ok(!castSpotIsPlacement('dark-cover'));
});

test('in front of a site means toward the attackers and more than 6 m away', async () => {
  const { inFrontOfSite } = await import('../src/engine/report.ts');
  const ctx = { sites: [{ id: 'S1', x: 0, y: 0, plants: 5 }], spawn: { attacker: [5000, 0] as [number, number] } };
  assert.equal(inFrontOfSite(1500, 0, ctx), true);
  assert.equal(inFrontOfSite(300, 0, ctx), false);
  assert.equal(inFrontOfSite(-1500, 0, ctx), false);
});

test('the round clock reads after the plant once 100 s have passed', () => {
  assert.equal(clockLabel(-2), 'buy phase');
  assert.equal(clockLabel(0.4), '1:40 on the round clock');
  assert.equal(clockLabel(40.6), '0:59 on the round clock');
  assert.equal(clockLabel(130), 'after the plant');
});
