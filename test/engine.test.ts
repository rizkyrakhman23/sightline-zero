import test from 'node:test';
import assert from 'node:assert/strict';
import { TACTICAL_MAPS } from '../src/engine/maps.ts';
import {
  computePolygonArea,
  computeVisibilityCone,
  evaluateCounterStratImpact,
  hasLineOfSight,
  type SmokeOccluder
} from '../src/engine/raycast.ts';
import { BUILTIN_MATCHES, interpolateTrail, parseGridJsonl } from '../src/engine/gridParser.ts';
import {
  buildOperatorProfile,
  detectUtilityWaste,
  generateCoachPlaybookMarkdown,
  predictOperatorBuy
} from '../src/engine/analytics.ts';

test('2D Raycast visibility cone shrinks substantially when Cloud9 drops a Counter-Smoke in the lane', () => {
  const map = TACTICAL_MAPS.ascent;
  const cone = {
    origin: { x: 785, y: 350 },
    aimAngleRad: (88 * Math.PI) / 180,
    fovRad: (44 * Math.PI) / 180,
    maxRange: 540
  };

  const baseline = computeVisibilityCone(cone, map.walls, []);
  const baselineArea = computePolygonArea(baseline);
  assert.ok(baselineArea > 20000, `Expected substantial baseline sightline area, got ${baselineArea}`);

  const c9Smoke: SmokeOccluder = {
    id: 'c9-s1',
    x: 790,
    y: 445,
    radius: 58,
    owner: 'cloud9',
    kind: 'smoke'
  };
  const impact = evaluateCounterStratImpact(cone, map.walls, [], [c9Smoke]);
  assert.ok(
    impact.blindedPercent >= 50,
    `Expected Counter-Smoke in A Main to blind >= 50% of Operator cone, got ${impact.blindedPercent}%`
  );
  assert.ok(impact.counteredArea < impact.baselineArea);
});

test('Flash & Recon detection respects wall occlusion via hasLineOfSight', () => {
  const wall = [{ a: { x: 500, y: 200 }, b: { x: 500, y: 600 } }];
  assert.equal(hasLineOfSight({ x: 300, y: 400 }, { x: 700, y: 400 }, wall), false);
  assert.equal(hasLineOfSight({ x: 300, y: 400 }, { x: 450, y: 400 }, wall), true);

  const cone = {
    origin: { x: 300, y: 400 },
    aimAngleRad: 0,
    fovRad: (60 * Math.PI) / 180,
    maxRange: 500
  };
  const blockedFlash: SmokeOccluder = { id: 'f1', x: 580, y: 400, radius: 40, owner: 'cloud9', kind: 'flash' };
  const directFlash: SmokeOccluder = { id: 'f2', x: 420, y: 400, radius: 40, owner: 'cloud9', kind: 'flash' };

  const blockedImpact = evaluateCounterStratImpact(cone, wall, [], [blockedFlash]);
  assert.equal(blockedImpact.flashDisrupted, false);

  const directImpact = evaluateCounterStratImpact(cone, wall, [], [directFlash]);
  assert.equal(directImpact.flashDisrupted, true);
  assert.ok(directImpact.blindedPercent >= 80);
});

test('parseGridJsonl parses nested GRID event envelopes and normalizes world coordinates', () => {
  const sampleJsonl = [
    JSON.stringify({
      map: 'Haven',
      events: [
        { type: 'player-bought-item', round: 4, t: 3, player: 'Yay', agent: 'Chamber', weapon: 'Operator', x: -3200, y: 5400, bank: 5400, team: 'OpTic' },
        { type: 'player-used-ability', round: 4, t: 8, player: 'Marved', agent: 'Omen', ability: 'Dark Cover', x: 1800, y: 2200 }
      ]
    }),
    JSON.stringify({
      type: 'player-killed-player',
      round: 4,
      t: 11,
      player: 'Yay',
      agent: 'Chamber',
      weapon: 'Operator',
      x: -2900,
      y: 4900
    })
  ].join('\n');

  const match = parseGridJsonl(sampleJsonl, 'vct-haven-sample.jsonl');
  assert.equal(match.mapId, 'haven');
  assert.equal(match.source, 'GRID_UPLOADED_JSONL');
  assert.equal(match.rounds.length, 1);
  assert.equal(match.primaryOperator.name, 'Yay');
  assert.ok(match.rounds[0].operatorSetup);
  assert.ok(match.rounds[0].operatorSetup.x >= 70 && match.rounds[0].operatorSetup.x <= 930);
  assert.ok(match.rounds[0].operatorSetup.y >= 70 && match.rounds[0].operatorSetup.y <= 930);
});

test('Operator Profiler, Utility Waste Detector, Economy Predictor, and Playbook Export work end-to-end', () => {
  const ascent = BUILTIN_MATCHES[0];
  const profile = buildOperatorProfile(ascent);
  assert.equal(profile.player, 'Aspas');
  assert.ok(profile.opBuyRateWhenRichPct === 100);
  assert.ok(profile.avgEarlyPeekSec > 0);

  const waste = detectUtilityWaste(ascent);
  assert.ok(waste.some((w) => w.kind === 'SMOKE_OVERLAP'), 'Should detect R3 double-smoke overlap on Ascent');
  assert.ok(waste.some((w) => w.kind === 'UNCAPITALIZED_UTILITY'), 'Should detect uncapitalized utility');

  const lowEco = predictOperatorBuy(3400, profile);
  assert.equal(lowEco.riskTier, 'LOW');
  const highEco = predictOperatorBuy(5500, profile);
  assert.equal(highEco.riskTier, 'CRITICAL');

  const pt = interpolateTrail(ascent.rounds[0].ghostTrails[0].keyframes, 17);
  assert.ok(pt.x > 0 && pt.y > 0);

  const md = generateCoachPlaybookMarkdown({
    match: ascent,
    profile,
    findings: waste,
    roundNumber: 3,
    impact: null,
    cloud9Utility: [],
    economyPrediction: highEco
  });
  assert.ok(md.includes('CLOUD9 ANTI-STRAT BRIEFING — ASCENT'));
  assert.ok(md.includes('Aspas'));
});
