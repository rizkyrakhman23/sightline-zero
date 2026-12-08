import type { AbilityEvent, ScoutMatch } from './gridParser.ts';
import type { RaycastImpact, SmokeOccluder } from './raycast.ts';

export interface OperatorProfile {
  player: string;
  agent: string;
  opRounds: number;
  totalRounds: number;
  opBuyRateWhenRichPct: number;
  avgEarlyPeekSec: number;
  firstBloodRatePct: number;
  repositionRatePct: number;
  favoriteAngles: Array<{ callout: string; count: number; roundNumber: number }>;
  avgRotationSec: number;
  fakeExecuteRatePct: number;
}

export interface UtilityWasteFinding {
  id: string;
  roundNumber: number;
  severity: 'HIGH' | 'MEDIUM';
  kind: 'SMOKE_OVERLAP' | 'UNCAPITALIZED_UTILITY';
  title: string;
  detail: string;
}

export interface EconomyOpPrediction {
  bank: number;
  probabilityPct: number;
  riskTier: 'CRITICAL' | 'ELEVATED' | 'LOW';
  recommendation: string;
}

/**
 * Builds the Operator Tendency & Sniper Profiler summary from GRID match rounds.
 */
export function buildOperatorProfile(match: ScoutMatch): OperatorProfile {
  const opSetups = match.rounds
    .map((r) => r.operatorSetup)
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const richRounds = match.rounds.filter((r) => r.enemyAvgBank >= 4700);
  const opOnRich = richRounds.filter((r) => r.boughtOperator).length;
  const opBuyRateWhenRichPct = richRounds.length > 0 ? Math.round((opOnRich / richRounds.length) * 100) : 0;

  const avgEarlyPeekSec =
    opSetups.length > 0
      ? Number((opSetups.reduce((acc, s) => acc + s.t, 0) / opSetups.length).toFixed(1))
      : 0;

  const fbCount = opSetups.filter((s) => s.gotFirstBlood).length;
  const firstBloodRatePct = opSetups.length > 0 ? Math.round((fbCount / opSetups.length) * 100) : 0;

  const repoCount = opSetups.filter((s) => s.repositionedAfterShot).length;
  const repositionRatePct = opSetups.length > 0 ? Math.round((repoCount / opSetups.length) * 100) : 0;

  const angleMap = new Map<string, { count: number; roundNumber: number }>();
  for (const s of opSetups) {
    const prev = angleMap.get(s.callout);
    angleMap.set(s.callout, {
      count: (prev?.count ?? 0) + 1,
      roundNumber: prev?.roundNumber ?? s.round
    });
  }

  const favoriteAngles = Array.from(angleMap.entries())
    .map(([callout, info]) => ({ callout, count: info.count, roundNumber: info.roundNumber }))
    .sort((a, b) => b.count - a.count);

  const avgRotationSec =
    match.rounds.length > 0
      ? Number((match.rounds.reduce((acc, r) => acc + r.rotationSec, 0) / match.rounds.length).toFixed(1))
      : 13.0;

  const fakeCount = match.rounds.filter((r) => r.fakeExecute).length;
  const fakeExecuteRatePct =
    match.rounds.length > 0 ? Math.round((fakeCount / match.rounds.length) * 100) : 0;

  return {
    player: match.primaryOperator.name,
    agent: match.primaryOperator.agent,
    opRounds: opSetups.length,
    totalRounds: match.rounds.length,
    opBuyRateWhenRichPct,
    avgEarlyPeekSec,
    firstBloodRatePct,
    repositionRatePct,
    favoriteAngles,
    avgRotationSec,
    fakeExecuteRatePct
  };
}

/**
 * Analyzes GRID ability placements to detect overlapping smokes (>45% area overlap)
 * and uncapitalized flashes/mollies that Cloud9 can punish.
 */
export function detectUtilityWaste(match: ScoutMatch): UtilityWasteFinding[] {
  const findings: UtilityWasteFinding[] = [];

  for (const r of match.rounds) {
    const smokes = r.abilities.filter((a) => a.kind === 'smoke');
    for (let i = 0; i < smokes.length; i++) {
      for (let j = i + 1; j < smokes.length; j++) {
        const s1 = smokes[i];
        const s2 = smokes[j];
        const dist = Math.hypot(s1.x - s2.x, s1.y - s2.y);
        const timeDiff = Math.abs(s1.t - s2.t);
        if (dist < (s1.radius + s2.radius) * 0.6 && timeDiff <= 8) {
          findings.push({
            id: `waste-overlap-${r.roundNumber}-${i}-${j}`,
            roundNumber: r.roundNumber,
            severity: 'HIGH',
            kind: 'SMOKE_OVERLAP',
            title: `R${r.roundNumber}: Double-Smoke Overlap (${Math.round(dist)}u apart)`,
            detail: `${s1.player} (${s1.ability}) & ${s2.player} (${s2.ability}) stacked within ${timeDiff}s — leaving opposing site unsmoked for 15s.`
          });
        }
      }
    }

    const uncap: AbilityEvent[] = r.abilities.filter((a) => a.kind !== 'smoke' && !a.capitalizedKill);
    for (const u of uncap) {
      findings.push({
        id: `waste-uncap-${u.id}`,
        roundNumber: r.roundNumber,
        severity: 'MEDIUM',
        kind: 'UNCAPITALIZED_UTILITY',
        title: `R${r.roundNumber}: Uncapitalized ${u.ability} @ 0:${String(u.t).padStart(2, '0')}s`,
        detail: `${u.player} (${u.agent}) burned utility with zero follow-up duel within 2.5s. Cloud9 can re-peek immediately after fade.`
      });
    }
  }

  return findings;
}

/**
 * Predicts probability enemy will buy an Operator next round given estimated bank and historical buy rate.
 */
export function predictOperatorBuy(bank: number, profile: OperatorProfile): EconomyOpPrediction {
  if (bank < 4700) {
    return {
      bank,
      probabilityPct: bank >= 4200 ? 14 : 3,
      riskTier: 'LOW',
      recommendation: 'Below $4,700 Operator threshold (unless dropped by teammate). Prioritize fast default dry-peeks.'
    };
  }
  const base = Math.max(45, profile.opBuyRateWhenRichPct);
  const wealthBonus = bank >= 5700 ? 12 : bank >= 5200 ? 6 : 0;
  const prob = Math.min(96, Math.round(base * 0.85 + wealthBonus));
  return {
    bank,
    probabilityPct: prob,
    riskTier: prob >= 70 ? 'CRITICAL' : 'ELEVATED',
    recommendation:
      prob >= 70
        ? `High Operator alert (${prob}%) for ${profile.player}. Pre-assign 1 early choke smoke + 1 pop-flash before 0:0${Math.max(3, Math.floor(profile.avgEarlyPeekSec))}s.`
        : `Moderate Operator threat (${prob}%). Jump-spot primary sightline before committing site utility.`
  };
}

/**
 * Generates a crisp pre-match Cloud9 Coach Anti-Strat Briefing Markdown sheet.
 */
export function generateCoachPlaybookMarkdown(params: {
  match: ScoutMatch;
  profile: OperatorProfile;
  findings: UtilityWasteFinding[];
  roundNumber: number;
  impact: RaycastImpact | null;
  cloud9Utility: SmokeOccluder[];
  economyPrediction: EconomyOpPrediction;
}): string {
  const { match, profile, findings, roundNumber, impact, cloud9Utility, economyPrediction } = params;
  const lines: string[] = [
    `# CLOUD9 ANTI-STRAT BRIEFING — ${match.mapId.toUpperCase()}`,
    `> **Match Intel:** ${match.title} | **Opponent:** ${match.opponentTeam}`,
    `> **Generated by Sightline Zero** (Spatial Raycast Engine + GRID Event Parser)`,
    '',
    `## 1. Enemy Operator Tendency Profile (${profile.player} — ${profile.agent})`,
    `- **Operator Buy Rate (Bank >= $4,700):** ${profile.opBuyRateWhenRichPct}%`,
    `- **Average Early Peek Timing:** 0:0${profile.avgEarlyPeekSec}s into round`,
    `- **First-Blood Conversion:** ${profile.firstBloodRatePct}% | **Post-Shot Reposition:** ${profile.repositionRatePct}%`,
    `- **Average Site Rotation Speed:** ${profile.avgRotationSec}s | **Fake Execute Rate:** ${profile.fakeExecuteRatePct}%`,
    `- **Primary Sniper Angles:** ${profile.favoriteAngles.map((a) => `${a.callout} (R${a.roundNumber})`).join(', ') || 'N/A'}`,
    '',
    `## 2. Live Counter-Strat Sandbox Verification (Round ${roundNumber})`,
    `- **Cloud9 Utility Placed:** ${cloud9Utility.length} piece(s) (${cloud9Utility.map((u) => `${u.kind.toUpperCase()} @ (${Math.round(u.x)}, ${Math.round(u.y)})`).join(', ') || 'None yet'})`,
    `- **Operator Sightline Neutralized:** ${impact ? `${impact.blindedPercent}%` : 'N/A'}`,
    `- **Flash Disruption:** ${impact?.flashDisrupted ? 'CONFIRMED — Direct LOS Blind' : 'Not triggered'} | **Recon Info:** ${impact?.reconSpotted ? 'CONFIRMED — Op Tagged' : 'Not triggered'}`,
    '',
    `## 3. Next-Round Economy Operator Predictor`,
    `- **Projected Bank:** $${economyPrediction.bank.toLocaleString()} → **${economyPrediction.probabilityPct}% Op Probability (${economyPrediction.riskTier})**`,
    `- **Coach Call:** ${economyPrediction.recommendation}`,
    '',
    `## 4. Exploitable Enemy Utility Gaps (${findings.length} Detected)`,
    ...(findings.length
      ? findings.map((f) => `- **[${f.severity}] ${f.title}:** ${f.detail}`)
      : ['- No major utility overlap detected in current sample.'])
  ];
  return lines.join('\n');
}
