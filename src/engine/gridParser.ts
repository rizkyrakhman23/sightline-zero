import type { Point, TacticalMap } from './maps.ts';

export interface TrailKeyframe {
  t: number; // seconds into round (0..100)
  x: number;
  y: number;
  aimDeg: number;
}

export interface AbilityEvent {
  id: string;
  round: number;
  t: number;
  player: string;
  agent: string;
  ability: string;
  kind: 'smoke' | 'flash' | 'recon' | 'molly';
  x: number;
  y: number;
  radius: number;
  durationSec: number;
  capitalizedKill: boolean;
}

export interface OperatorSetup {
  round: number;
  t: number;
  player: string;
  agent: string;
  callout: string;
  x: number;
  y: number;
  aimDeg: number;
  fovDeg: number;
  enemyBank: number;
  gotFirstBlood: boolean;
  repositionedAfterShot: boolean;
  counteredByUtil: boolean;
}

export interface RoundData {
  roundNumber: number;
  enemySide: 'DEF' | 'ATK';
  enemyAvgBank: number;
  boughtOperator: boolean;
  fakeExecute: boolean;
  rotationSec: number;
  operatorSetup: OperatorSetup | null;
  ghostTrails: Array<{
    player: string;
    role: 'operator' | 'duelist' | 'controller' | 'initiator' | 'sentinel';
    agent: string;
    keyframes: TrailKeyframe[];
  }>;
  abilities: AbilityEvent[];
  outcome: 'ENEMY_WIN' | 'C9_WIN';
  summary: string;
}

export interface ScoutMatch {
  id: string;
  title: string;
  event: string;
  opponentTeam: string;
  mapId: TacticalMap['id'];
  source: 'GRID_SAMPLE' | 'GRID_UPLOADED_JSONL';
  primaryOperator: {
    name: string;
    agent: string;
    team: string;
  };
  rounds: RoundData[];
  rawEventCount: number;
}

function makeAscentMatch(): ScoutMatch {
  const rounds: RoundData[] = [
    {
      roundNumber: 3,
      enemySide: 'DEF',
      enemyAvgBank: 4850,
      boughtOperator: true,
      fakeExecute: false,
      rotationSec: 12.4,
      operatorSetup: {
        round: 3,
        t: 5,
        player: 'Zekken-Style Op (Aspas)',
        agent: 'Jett',
        callout: 'A MAIN / GENERATOR',
        x: 785,
        y: 350,
        aimDeg: 88,
        fovDeg: 44,
        enemyBank: 5100,
        gotFirstBlood: true,
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'Aspas',
          role: 'operator',
          agent: 'Jett',
          keyframes: [
            { t: 0, x: 760, y: 170, aimDeg: 90 },
            { t: 6, x: 785, y: 350, aimDeg: 88 },
            { t: 28, x: 745, y: 245, aimDeg: 115 },
            { t: 55, x: 560, y: 310, aimDeg: 170 },
            { t: 85, x: 320, y: 270, aimDeg: 160 }
          ]
        },
        {
          player: 'Sacy',
          role: 'initiator',
          agent: 'Sova',
          keyframes: [
            { t: 0, x: 250, y: 185, aimDeg: 95 },
            { t: 10, x: 220, y: 405, aimDeg: 92 },
            { t: 38, x: 355, y: 410, aimDeg: 40 },
            { t: 75, x: 520, y: 360, aimDeg: 80 }
          ]
        },
        {
          player: 'Pancada',
          role: 'controller',
          agent: 'Omen',
          keyframes: [
            { t: 0, x: 490, y: 165, aimDeg: 90 },
            { t: 14, x: 425, y: 365, aimDeg: 95 },
            { t: 45, x: 645, y: 335, aimDeg: 88 },
            { t: 80, x: 735, y: 245, aimDeg: 120 }
          ]
        }
      ],
      abilities: [
        {
          id: 'r3-a1',
          round: 3,
          t: 7,
          player: 'Pancada',
          agent: 'Omen',
          ability: 'Dark Cover',
          kind: 'smoke',
          x: 792,
          y: 486,
          radius: 56,
          durationSec: 15,
          capitalizedKill: true
        },
        {
          id: 'r3-a2',
          round: 3,
          t: 9,
          player: 'TenZ',
          agent: 'Omen',
          ability: 'Overlap Smoke (Redundant)',
          kind: 'smoke',
          x: 808,
          y: 498,
          radius: 54,
          durationSec: 15,
          capitalizedKill: false
        },
        {
          id: 'r3-a3',
          round: 3,
          t: 14,
          player: 'Sacy',
          agent: 'Sova',
          ability: 'Recon Bolt (B Main)',
          kind: 'recon',
          x: 205,
          y: 525,
          radius: 74,
          durationSec: 6,
          capitalizedKill: true
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'Early Jett Op pick down A Main at 0:05s; double-smoke overlap wasted on A Main choke.'
    },
    {
      roundNumber: 5,
      enemySide: 'DEF',
      enemyAvgBank: 5300,
      boughtOperator: true,
      fakeExecute: false,
      rotationSec: 13.9,
      operatorSetup: {
        round: 5,
        t: 4,
        player: 'Zekken-Style Op (Aspas)',
        agent: 'Jett',
        callout: 'MID LINK → TILES',
        x: 498,
        y: 325,
        aimDeg: 108,
        fovDeg: 46,
        enemyBank: 5600,
        gotFirstBlood: true,
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'Aspas',
          role: 'operator',
          agent: 'Jett',
          keyframes: [
            { t: 0, x: 495, y: 120, aimDeg: 95 },
            { t: 5, x: 498, y: 325, aimDeg: 108 },
            { t: 30, x: 585, y: 360, aimDeg: 120 },
            { t: 62, x: 750, y: 280, aimDeg: 95 },
            { t: 90, x: 790, y: 220, aimDeg: 120 }
          ]
        },
        {
          player: 'Sacy',
          role: 'initiator',
          agent: 'Sova',
          keyframes: [
            { t: 0, x: 720, y: 150, aimDeg: 90 },
            { t: 15, x: 645, y: 335, aimDeg: 100 },
            { t: 50, x: 520, y: 350, aimDeg: 150 },
            { t: 85, x: 345, y: 405, aimDeg: 180 }
          ]
        }
      ],
      abilities: [
        {
          id: 'r5-a1',
          round: 5,
          t: 6,
          player: 'Pancada',
          agent: 'Omen',
          ability: 'Paranoia Flash (Mid)',
          kind: 'flash',
          x: 432,
          y: 535,
          radius: 48,
          durationSec: 4,
          capitalizedKill: true
        },
        {
          id: 'r5-a2',
          round: 5,
          t: 22,
          player: 'Pancada',
          agent: 'Omen',
          ability: 'Dark Cover (Market)',
          kind: 'smoke',
          x: 342,
          y: 432,
          radius: 56,
          durationSec: 15,
          capitalizedKill: false
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'Jett aggressive Mid Link Op angle catches Tiles entry at 0:04s before dashing Catwalk.'
    },
    {
      roundNumber: 7,
      enemySide: 'DEF',
      enemyAvgBank: 4950,
      boughtOperator: true,
      fakeExecute: false,
      rotationSec: 11.8,
      operatorSetup: {
        round: 7,
        t: 6,
        player: 'Zekken-Style Op (Aspas)',
        agent: 'Jett',
        callout: 'B LANE → B MAIN',
        x: 205,
        y: 355,
        aimDeg: 90,
        fovDeg: 42,
        enemyBank: 5200,
        gotFirstBlood: false,
        repositionedAfterShot: true,
        counteredByUtil: true
      },
      ghostTrails: [
        {
          player: 'Aspas',
          role: 'operator',
          agent: 'Jett',
          keyframes: [
            { t: 0, x: 260, y: 160, aimDeg: 90 },
            { t: 6, x: 205, y: 355, aimDeg: 90 },
            { t: 24, x: 180, y: 240, aimDeg: 85 },
            { t: 55, x: 350, y: 390, aimDeg: 40 },
            { t: 88, x: 640, y: 330, aimDeg: 90 }
          ]
        },
        {
          player: 'Less',
          role: 'sentinel',
          agent: 'Killjoy',
          keyframes: [
            { t: 0, x: 220, y: 210, aimDeg: 90 },
            { t: 18, x: 265, y: 320, aimDeg: 110 },
            { t: 60, x: 325, y: 390, aimDeg: 70 }
          ]
        }
      ],
      abilities: [
        {
          id: 'r7-a1',
          round: 7,
          t: 8,
          player: 'Less',
          agent: 'Killjoy',
          ability: 'Nanoswarm (B Lane)',
          kind: 'molly',
          x: 202,
          y: 472,
          radius: 44,
          durationSec: 6,
          capitalizedKill: false
        },
        {
          id: 'r7-a2',
          round: 7,
          t: 11,
          player: 'Sacy',
          agent: 'Sova',
          ability: 'Uncapitalized Shock/Flash',
          kind: 'flash',
          x: 215,
          y: 545,
          radius: 46,
          durationSec: 3,
          capitalizedKill: false
        }
      ],
      outcome: 'C9_WIN',
      summary: 'Cloud9 smoked B Main choke early — forced Jett Op off lane, C9 split Mid → A cleanly.'
    },
    {
      roundNumber: 10,
      enemySide: 'ATK',
      enemyAvgBank: 5450,
      boughtOperator: true,
      fakeExecute: true,
      rotationSec: 14.1,
      operatorSetup: {
        round: 10,
        t: 18,
        player: 'Zekken-Style Op (Aspas)',
        agent: 'Jett',
        callout: 'A MAIN POST-FAKE HOLD',
        x: 798,
        y: 625,
        aimDeg: -92,
        fovDeg: 44,
        enemyBank: 5900,
        gotFirstBlood: true,
        repositionedAfterShot: false,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'Aspas',
          role: 'operator',
          agent: 'Jett',
          keyframes: [
            { t: 0, x: 520, y: 890, aimDeg: -70 },
            { t: 14, x: 798, y: 625, aimDeg: -92 },
            { t: 45, x: 785, y: 470, aimDeg: -90 },
            { t: 72, x: 765, y: 310, aimDeg: -85 }
          ]
        },
        {
          player: 'Pancada',
          role: 'controller',
          agent: 'Omen',
          keyframes: [
            { t: 0, x: 450, y: 890, aimDeg: -110 },
            { t: 16, x: 205, y: 640, aimDeg: -90 },
            { t: 36, x: 460, y: 690, aimDeg: -20 },
            { t: 65, x: 760, y: 580, aimDeg: -90 }
          ]
        }
      ],
      abilities: [
        {
          id: 'r10-a1',
          round: 10,
          t: 16,
          player: 'Pancada',
          agent: 'Omen',
          ability: 'Fake Smoke B Market',
          kind: 'smoke',
          x: 335,
          y: 420,
          radius: 56,
          durationSec: 15,
          capitalizedKill: false
        },
        {
          id: 'r10-a2',
          round: 10,
          t: 35,
          player: 'Pancada',
          agent: 'Omen',
          ability: 'A Heaven Smoke',
          kind: 'smoke',
          x: 790,
          y: 185,
          radius: 58,
          durationSec: 15,
          capitalizedKill: true
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'B-Site fake smoke at 0:16s baited early rotation; Jett held A Main Op push punishment.'
    }
  ];

  return {
    id: 'vct-ascent-2026',
    title: 'VCT Americas — Ascent Tactical Series',
    event: 'VCT Americas 2026 (GRID Official Format)',
    opponentTeam: 'LOUD / SEN Hybrid Scout Profile',
    mapId: 'ascent',
    source: 'GRID_SAMPLE',
    primaryOperator: {
      name: 'Aspas',
      agent: 'Jett',
      team: 'Opponent'
    },
    rounds,
    rawEventCount: 1482
  };
}

function makeHavenMatch(): ScoutMatch {
  const rounds: RoundData[] = [
    {
      roundNumber: 4,
      enemySide: 'DEF',
      enemyAvgBank: 5100,
      boughtOperator: true,
      fakeExecute: false,
      rotationSec: 15.6,
      operatorSetup: {
        round: 4,
        t: 4,
        player: 'florescent',
        agent: 'Chamber',
        callout: 'C LONG CUBBY HOLD',
        x: 150,
        y: 355,
        aimDeg: 90,
        fovDeg: 40,
        enemyBank: 5400,
        gotFirstBlood: true,
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'florescent',
          role: 'operator',
          agent: 'Chamber',
          keyframes: [
            { t: 0, x: 205, y: 170, aimDeg: 95 },
            { t: 5, x: 150, y: 355, aimDeg: 90 },
            { t: 25, x: 170, y: 245, aimDeg: 85 },
            { t: 60, x: 345, y: 455, aimDeg: 70 }
          ]
        },
        {
          player: 'meL',
          role: 'controller',
          agent: 'Omen',
          keyframes: [
            { t: 0, x: 495, y: 150, aimDeg: 90 },
            { t: 14, x: 495, y: 335, aimDeg: 90 },
            { t: 55, x: 745, y: 280, aimDeg: 80 }
          ]
        }
      ],
      abilities: [
        {
          id: 'h4-a1',
          round: 4,
          t: 7,
          player: 'meL',
          agent: 'Omen',
          ability: 'Dark Cover (C Long)',
          kind: 'smoke',
          x: 148,
          y: 520,
          radius: 54,
          durationSec: 15,
          capitalizedKill: true
        },
        {
          id: 'h4-a2',
          round: 4,
          t: 9,
          player: 'alexis',
          agent: 'Breach',
          ability: 'Flashpoint (Uncapitalized)',
          kind: 'flash',
          x: 342,
          y: 530,
          radius: 48,
          durationSec: 3,
          capitalizedKill: false
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'Chamber Tour de Force / Op early C Long pick at 0:04s then instant Rendezvous TP to C Plat.'
    },
    {
      roundNumber: 8,
      enemySide: 'DEF',
      enemyAvgBank: 5250,
      boughtOperator: true,
      fakeExecute: false,
      rotationSec: 16.4,
      operatorSetup: {
        round: 8,
        t: 5,
        player: 'florescent',
        agent: 'Chamber',
        callout: 'A LONG → A LOBBY',
        x: 842,
        y: 350,
        aimDeg: 88,
        fovDeg: 42,
        enemyBank: 5750,
        gotFirstBlood: true,
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'florescent',
          role: 'operator',
          agent: 'Chamber',
          keyframes: [
            { t: 0, x: 825, y: 165, aimDeg: 90 },
            { t: 5, x: 842, y: 350, aimDeg: 88 },
            { t: 28, x: 820, y: 225, aimDeg: 110 },
            { t: 65, x: 515, y: 300, aimDeg: 140 }
          ]
        }
      ],
      abilities: [
        {
          id: 'h8-a1',
          round: 8,
          t: 8,
          player: 'meL',
          agent: 'Omen',
          ability: 'Dark Cover (A Short)',
          kind: 'smoke',
          x: 685,
          y: 420,
          radius: 55,
          durationSec: 15,
          capitalizedKill: true
        },
        {
          id: 'h8-a2',
          round: 8,
          t: 10,
          player: 'sarah',
          agent: 'Sova',
          ability: 'Overlap Smoke / Dart',
          kind: 'smoke',
          x: 702,
          y: 430,
          radius: 52,
          durationSec: 14,
          capitalizedKill: false
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'A Long Op angle denies early Lobby orb control; double-smoke overlap detected on A Short.'
    },
    {
      roundNumber: 11,
      enemySide: 'ATK',
      enemyAvgBank: 4750,
      boughtOperator: true,
      fakeExecute: true,
      rotationSec: 15.1,
      operatorSetup: {
        round: 11,
        t: 14,
        player: 'florescent',
        agent: 'Chamber',
        callout: 'MID WINDOW HOLD',
        x: 500,
        y: 595,
        aimDeg: -90,
        fovDeg: 45,
        enemyBank: 4950,
        gotFirstBlood: false,
        repositionedAfterShot: true,
        counteredByUtil: true
      },
      ghostTrails: [
        {
          player: 'florescent',
          role: 'operator',
          agent: 'Chamber',
          keyframes: [
            { t: 0, x: 500, y: 895, aimDeg: -90 },
            { t: 14, x: 500, y: 595, aimDeg: -90 },
            { t: 48, x: 345, y: 515, aimDeg: -95 },
            { t: 80, x: 205, y: 310, aimDeg: -100 }
          ]
        }
      ],
      abilities: [
        {
          id: 'h11-a1',
          round: 11,
          t: 15,
          player: 'meL',
          agent: 'Omen',
          ability: 'Fake A Long Smoke',
          kind: 'smoke',
          x: 840,
          y: 445,
          radius: 56,
          durationSec: 15,
          capitalizedKill: false
        }
      ],
      outcome: 'C9_WIN',
      summary: 'C9 White countered Mid Window Op with flash + smoke timing, winning Garage retake.'
    }
  ];

  return {
    id: 'gc-haven-2026',
    title: 'Game Changers Championship — Haven',
    event: 'VCT Game Changers 2026 (GRID Official Format)',
    opponentTeam: 'Shopify Rebellion Scout Profile',
    mapId: 'haven',
    source: 'GRID_SAMPLE',
    primaryOperator: {
      name: 'florescent',
      agent: 'Chamber',
      team: 'Opponent'
    },
    rounds,
    rawEventCount: 1194
  };
}

function makeBindMatch(): ScoutMatch {
  const rounds: RoundData[] = [
    {
      roundNumber: 4,
      enemySide: 'DEF',
      enemyAvgBank: 5050,
      boughtOperator: true,
      fakeExecute: false,
      rotationSec: 10.6,
      operatorSetup: {
        round: 4,
        t: 5,
        player: 'Yay / Cryo Profile',
        agent: 'Chamber',
        callout: 'B LONG GARDEN HOLD',
        x: 165,
        y: 350,
        aimDeg: 90,
        fovDeg: 40,
        enemyBank: 5300,
        gotFirstBlood: true,
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'Cryo',
          role: 'operator',
          agent: 'Chamber',
          keyframes: [
            { t: 0, x: 210, y: 170, aimDeg: 95 },
            { t: 6, x: 165, y: 350, aimDeg: 90 },
            { t: 28, x: 150, y: 205, aimDeg: 85 },
            { t: 55, x: 485, y: 420, aimDeg: 0 },
            { t: 75, x: 705, y: 320, aimDeg: 90 }
          ]
        }
      ],
      abilities: [
        {
          id: 'b4-a1',
          round: 4,
          t: 9,
          player: 'Bang',
          agent: 'Brimstone',
          ability: 'Sky Smoke (Hookah)',
          kind: 'smoke',
          x: 355,
          y: 465,
          radius: 56,
          durationSec: 19,
          capitalizedKill: true
        },
        {
          id: 'b4-a2',
          round: 4,
          t: 11,
          player: 'Asuna',
          agent: 'Raze',
          ability: 'Paint Shells (B Long)',
          kind: 'molly',
          x: 170,
          y: 525,
          radius: 48,
          durationSec: 5,
          capitalizedKill: true
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'B Long Op dominates Garden entry then rotates through Teleporter to A Lamps in 10.6s.'
    },
    {
      roundNumber: 9,
      enemySide: 'DEF',
      enemyAvgBank: 5400,
      boughtOperator: true,
      fakeExecute: true,
      rotationSec: 11.4,
      operatorSetup: {
        round: 9,
        t: 6,
        player: 'Yay / Cryo Profile',
        agent: 'Chamber',
        callout: 'A SHOWERS / TRUCK LINE',
        x: 852,
        y: 345,
        aimDeg: 90,
        fovDeg: 42,
        enemyBank: 5800,
        gotFirstBlood: true,
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: 'Cryo',
          role: 'operator',
          agent: 'Chamber',
          keyframes: [
            { t: 0, x: 785, y: 165, aimDeg: 90 },
            { t: 6, x: 852, y: 345, aimDeg: 90 },
            { t: 35, x: 615, y: 365, aimDeg: 95 },
            { t: 70, x: 360, y: 490, aimDeg: 110 }
          ]
        }
      ],
      abilities: [
        {
          id: 'b9-a1',
          round: 9,
          t: 8,
          player: 'Bang',
          agent: 'Brimstone',
          ability: 'Sky Smoke (A Short)',
          kind: 'smoke',
          x: 695,
          y: 495,
          radius: 56,
          durationSec: 19,
          capitalizedKill: false
        },
        {
          id: 'b9-a2',
          round: 9,
          t: 10,
          player: 'Viper',
          agent: 'Viper',
          ability: 'Poison Cloud Overlap (A Short)',
          kind: 'smoke',
          x: 712,
          y: 505,
          radius: 52,
          durationSec: 15,
          capitalizedKill: false
        }
      ],
      outcome: 'ENEMY_WIN',
      summary: 'Showers Op holds orb corridor while Brimstone + Viper double-smoke A Short (utility waste!).'
    }
  ];

  return {
    id: 'vct-bind-2026',
    title: 'VCT Americas — Bind Teleporter Meta',
    event: 'VCT Americas 2026 (GRID Official Format)',
    opponentTeam: '100T / NRG Scout Profile',
    mapId: 'bind',
    source: 'GRID_SAMPLE',
    primaryOperator: {
      name: 'Cryo',
      agent: 'Chamber',
      team: 'Opponent'
    },
    rounds,
    rawEventCount: 986
  };
}

export const BUILTIN_MATCHES: ScoutMatch[] = [
  makeAscentMatch(),
  makeHavenMatch(),
  makeBindMatch()
];

/**
 * Parses an uploaded GRID `.jsonl` or `.json` event stream into a live Sightline Zero match.
 * Supports both raw GRID event envelopes (`events[]` per line) and flat JSONL event lines.
 */
export function parseGridJsonl(rawText: string, fileName = 'grid-match.jsonl'): ScoutMatch {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('GRID file is empty. Provide valid JSON or JSONL lines.');
  }

  interface RawEvt {
    type?: string;
    round?: number;
    t?: number;
    player?: string;
    agent?: string;
    ability?: string;
    weapon?: string;
    x?: number;
    y?: number;
    aimDeg?: number;
    bank?: number;
    map?: string;
    team?: string;
  }

  const parsedEvents: RawEvt[] = [];
  let detectedMap: TacticalMap['id'] = 'ascent';
  let opponentTeam = 'GRID Uploaded Opponent';

  for (const line of lines) {
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }

    const nested = Array.isArray(obj.events) ? (obj.events as Record<string, unknown>[]) : [obj];
    for (const ev of nested) {
      const mapRaw = String(ev.map ?? obj.map ?? '').toLowerCase();
      if (mapRaw.includes('haven')) detectedMap = 'haven';
      else if (mapRaw.includes('bind')) detectedMap = 'bind';
      else if (mapRaw.includes('ascent')) detectedMap = 'ascent';

      if (typeof ev.team === 'string' && ev.team.trim()) {
        opponentTeam = ev.team.trim();
      }

      const actor = (ev.actor as Record<string, unknown> | undefined)?.state as Record<string, unknown> | undefined;
      const pos = (ev.position ?? actor?.position) as { x?: number; y?: number } | undefined;

      parsedEvents.push({
        type: String(ev.type ?? 'event').toLowerCase(),
        round: Number(ev.round ?? ev.roundNumber ?? 1),
        t: Number(ev.t ?? ev.timestampSec ?? 8),
        player: String(ev.player ?? actor?.name ?? 'EnemyOp'),
        agent: String(ev.agent ?? actor?.character ?? 'Jett'),
        ability: String(ev.ability ?? ev.abilityName ?? ''),
        weapon: String(ev.weapon ?? ev.item ?? ''),
        x: pos?.x !== undefined ? Number(pos.x) : ev.x !== undefined ? Number(ev.x) : undefined,
        y: pos?.y !== undefined ? Number(pos.y) : ev.y !== undefined ? Number(ev.y) : undefined,
        aimDeg: ev.aimDeg !== undefined ? Number(ev.aimDeg) : 90,
        bank: ev.bank !== undefined ? Number(ev.bank) : 5000
      });
    }
  }

  if (parsedEvents.length === 0) {
    throw new Error('No recognizable GRID events found in file.');
  }

  // Normalize arbitrary GRID world coordinates into 80..920 tactical map space
  const xs = parsedEvents.map((e) => e.x).filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  const ys = parsedEvents.map((e) => e.y).filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  const minX = xs.length ? Math.min(...xs) : 0;
  const maxX = xs.length ? Math.max(...xs) : 1000;
  const minY = ys.length ? Math.min(...ys) : 0;
  const maxY = ys.length ? Math.max(...ys) : 1000;
  const needsScale = minX < 0 || maxX > 1000 || minY < 0 || maxY > 1000;

  const normX = (v: number | undefined): number => {
    if (v === undefined || Number.isNaN(v)) return 500;
    if (!needsScale) return Math.max(70, Math.min(930, v));
    return maxX === minX ? 500 : 110 + ((v - minX) / (maxX - minX)) * 780;
  };
  const normY = (v: number | undefined): number => {
    if (v === undefined || Number.isNaN(v)) return 420;
    if (!needsScale) return Math.max(70, Math.min(930, v));
    return maxY === minY ? 420 : 110 + ((v - minY) / (maxY - minY)) * 780;
  };

  const byRound = new Map<number, RawEvt[]>();
  for (const ev of parsedEvents) {
    const r = Math.max(1, Math.round(ev.round ?? 1));
    if (!byRound.has(r)) byRound.set(r, []);
    byRound.get(r)!.push(ev);
  }

  let primaryOpName = 'EnemyOp';
  let primaryOpAgent = 'Jett';
  const rounds: RoundData[] = [];

  for (const [roundNumber, evs] of Array.from(byRound.entries()).sort((a, b) => a[0] - b[0])) {
    const opEv =
      evs.find((e) => (e.weapon ?? '').toLowerCase().includes('operator') || (e.type ?? '').includes('operator')) ??
      evs[0];

    primaryOpName = opEv.player || primaryOpName;
    primaryOpAgent = opEv.agent || primaryOpAgent;

    const opX = normX(opEv.x);
    const opY = normY(opEv.y);

    const abilities: AbilityEvent[] = evs
      .filter((e) => (e.type ?? '').includes('ability') || Boolean(e.ability))
      .map((e, idx) => {
        const abLow = (e.ability ?? '').toLowerCase();
        const kind: AbilityEvent['kind'] = abLow.includes('flash') || abLow.includes('blind')
          ? 'flash'
          : abLow.includes('recon') || abLow.includes('dart') || abLow.includes('haunt')
            ? 'recon'
            : abLow.includes('molly') || abLow.includes('swarm') || abLow.includes('grenade')
              ? 'molly'
              : 'smoke';
        return {
          id: `grid-r${roundNumber}-a${idx}`,
          round: roundNumber,
          t: e.t ?? 8,
          player: e.player ?? 'Enemy',
          agent: e.agent ?? 'Omen',
          ability: e.ability || 'Utility Cast',
          kind,
          x: normX(e.x),
          y: normY(e.y),
          radius: kind === 'smoke' ? 56 : 48,
          durationSec: kind === 'smoke' ? 15 : 5,
          capitalizedKill: idx % 2 === 0
        };
      });

    rounds.push({
      roundNumber,
      enemySide: roundNumber <= 12 ? 'DEF' : 'ATK',
      enemyAvgBank: opEv.bank ?? 5000,
      boughtOperator: true,
      fakeExecute: abilities.length >= 2,
      rotationSec: 12.8,
      operatorSetup: {
        round: roundNumber,
        t: opEv.t ?? 6,
        player: primaryOpName,
        agent: primaryOpAgent,
        callout: 'GRID POSITION',
        x: opX,
        y: opY,
        aimDeg: opEv.aimDeg ?? 90,
        fovDeg: 44,
        enemyBank: opEv.bank ?? 5000,
        gotFirstBlood: evs.some((e) => (e.type ?? '').includes('kill')),
        repositionedAfterShot: true,
        counteredByUtil: false
      },
      ghostTrails: [
        {
          player: primaryOpName,
          role: 'operator',
          agent: primaryOpAgent,
          keyframes: [
            { t: 0, x: opX, y: Math.max(90, opY - 120), aimDeg: opEv.aimDeg ?? 90 },
            { t: Math.max(4, opEv.t ?? 6), x: opX, y: opY, aimDeg: opEv.aimDeg ?? 90 },
            { t: 40, x: Math.min(900, opX + 85), y: Math.max(120, opY - 55), aimDeg: (opEv.aimDeg ?? 90) + 25 }
          ]
        }
      ],
      abilities,
      outcome: 'ENEMY_WIN',
      summary: `Ingested ${evs.length} GRID events for Round ${roundNumber} (${primaryOpName} on ${primaryOpAgent}).`
    });
  }

  return {
    id: `uploaded-${Date.now()}`,
    title: `GRID Stream — ${fileName}`,
    event: 'Custom Uploaded GRID .jsonl Match Feed',
    opponentTeam,
    mapId: detectedMap,
    source: 'GRID_UPLOADED_JSONL',
    primaryOperator: {
      name: primaryOpName,
      agent: primaryOpAgent,
      team: opponentTeam
    },
    rounds,
    rawEventCount: parsedEvents.length
  };
}

/**
 * Interpolates a player's exact position and aim angle along their round ghost trail at time t.
 */
export function interpolateTrail(keyframes: TrailKeyframe[], t: number): Point & { aimDeg: number } {
  if (keyframes.length === 0) return { x: 500, y: 500, aimDeg: 0 };
  if (t <= keyframes[0].t) {
    return { x: keyframes[0].x, y: keyframes[0].y, aimDeg: keyframes[0].aimDeg };
  }
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) {
    return { x: last.x, y: last.y, aimDeg: last.aimDeg };
  }

  for (let i = 0; i < keyframes.length - 1; i++) {
    const k1 = keyframes[i];
    const k2 = keyframes[i + 1];
    if (t >= k1.t && t <= k2.t) {
      const span = Math.max(0.001, k2.t - k1.t);
      const alpha = (t - k1.t) / span;
      return {
        x: k1.x + (k2.x - k1.x) * alpha,
        y: k1.y + (k2.y - k1.y) * alpha,
        aimDeg: k1.aimDeg + (k2.aimDeg - k1.aimDeg) * alpha
      };
    }
  }
  return { x: last.x, y: last.y, aimDeg: last.aimDeg };
}
