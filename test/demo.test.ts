// The judge demo must never carry round-level rows. Hand-made fixture, NOT GRID data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { looksAggregate, opLite, publicPrep } from '../src/engine/demo.ts';
import type { OperatorProfile } from '../src/engine/scout.ts';

const engagement = (t: number, kind: 'kill' | 'death', x: number) => ({
  seriesId: 's', gameId: 'g', map: 'lotus', date: '2026-01-01', event: 'e', opponent: 'o', side: 'defender' as const,
  round: 3, t, at: 1_700_000_000_000, player: 'p1', won: true, pos: [x, 100] as [number, number], kind, push: null
});

test('opLite keeps counts and 4 m heat cells, and drops every engagement row', () => {
  const op: OperatorProfile = {
    rounds: 10, roundsWithOp: 4, buyRate: 0.4, holders: { p1: 4 }, holderAgents: { jett: 4 },
    byEconomy: [{ label: 'Full buy', rounds: 6, withOp: 4 }],
    engagements: [engagement(5, 'kill', 120), engagement(8, 'kill', 300), engagement(50, 'death', 5000)],
    windows: [
      { label: '0-20 s', from: -Infinity, to: 20, count: 2 },
      { label: '20-40 s', from: 20, to: 40, count: 0 },
      { label: '40 s+', from: 40, to: Infinity, count: 1 }
    ],
    handoffs: 0, spots: []
  };
  const lite = opLite(op);
  assert.equal(lite.kills, 2);
  assert.equal(lite.deaths, 1);
  assert.deepEqual(lite.heat.sort((a, b) => a[0] - b[0]), [[200, 200, 0, 1, 2], [5000, 200, 2, 0, 1]]);
  assert.ok(!('engagements' in lite) && !('spots' in lite));
  assert.ok(looksAggregate(lite));
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(lite)));
  assert.equal(JSON.parse(JSON.stringify(lite)).windows[0].from, -1, 'infinite bounds survive JSON');
});

test('looksAggregate rejects UTC moments and evidence rows anywhere in the tree', () => {
  assert.equal(looksAggregate({ a: [{ b: { at: 1 } }] }), false);
  assert.equal(looksAggregate({ spot: { items: [] } }), false);
  assert.equal(looksAggregate({ share: 0.4, rounds: 12, players: { p1: 3 } }), true);
});

test('publicPrep drops the UTC moment of every round to watch', () => {
  const model = {
    us: 'C9', them: 'X', rounds: 10, matches: 2,
    maps: [{ map: 'lotus', games: 2, oursRounds: 0, ours: [], vod: [{ date: '2026-01-01', event: 'e', opponent: 'Y', map: 'lotus', round: 4, side: 'defender' as const, at: 123, why: 'setup' }],
      defence: { rounds: 5, utility: [], operator: [], counters: [], habits: [] }, attack: { rounds: 5, utility: [], operator: [], counters: [], habits: [] } }]
  };
  const pub = publicPrep(model);
  assert.ok(looksAggregate(pub));
  assert.equal(pub.maps[0].vod[0].round, 4);
});

test('the committed judge demo bundle holds aggregate results only', async () => {
  const { existsSync, readdirSync, readFileSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const dir = join(import.meta.dirname, '..', 'public', 'demo');
  if (!existsSync(dir)) return;
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
  walk(dir);
  assert.ok(files.length > 0);
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    assert.ok(looksAggregate(JSON.parse(text)), `${f} holds event-level fields`);
    assert.ok(!/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text), `${f} holds a UTC timestamp`);
  }
});
