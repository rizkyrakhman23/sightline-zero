export interface Point {
  x: number;
  y: number;
}

export interface Segment {
  a: Point;
  b: Point;
}

export interface MapZone {
  id: string;
  label: string;
  kind: 'site' | 'mid' | 'spawn' | 'choke';
  x: number;
  y: number;
  w: number;
  h: number;
  accent?: string;
}

export interface Callout {
  name: string;
  x: number;
  y: number;
}

export interface TacticalMap {
  id: 'ascent' | 'haven' | 'bind';
  name: string;
  subtitle: string;
  bounds: { width: number; height: number };
  zones: MapZone[];
  walls: Segment[];
  callouts: Callout[];
  rotationSecondsAB: number;
}

function rectWalls(x: number, y: number, w: number, h: number): Segment[] {
  const p1 = { x, y };
  const p2 = { x: x + w, y };
  const p3 = { x: x + w, y: y + h };
  const p4 = { x, y: y + h };
  return [
    { a: p1, b: p2 },
    { a: p2, b: p3 },
    { a: p3, b: p4 },
    { a: p4, b: p1 }
  ];
}

function seg(x1: number, y1: number, x2: number, y2: number): Segment {
  return { a: { x: x1, y: y1 }, b: { x: x2, y: y2 } };
}

export const TACTICAL_MAPS: Record<TacticalMap['id'], TacticalMap> = {
  ascent: {
    id: 'ascent',
    name: 'ASCENT',
    subtitle: 'Venice Floating Citadel • Mid-Control & Operator Corridor Meta',
    bounds: { width: 1000, height: 1000 },
    rotationSecondsAB: 13.5,
    zones: [
      { id: 'def-spawn', label: 'DEFENDER SPAWN', kind: 'spawn', x: 350, y: 38, w: 300, h: 80, accent: '#00AEEF' },
      { id: 'atk-spawn', label: 'ATTACKER SPAWN', kind: 'spawn', x: 350, y: 880, w: 300, h: 80, accent: '#FF3B5C' },
      { id: 'site-b', label: 'B SITE', kind: 'site', x: 105, y: 180, w: 225, h: 215, accent: '#38BDF8' },
      { id: 'site-a', label: 'A SITE', kind: 'site', x: 670, y: 180, w: 225, h: 215, accent: '#38BDF8' },
      { id: 'mid-courtyard', label: 'MID COURTYARD', kind: 'mid', x: 380, y: 340, w: 240, h: 270, accent: '#A855F7' },
      { id: 'b-main', label: 'B MAIN', kind: 'choke', x: 130, y: 500, w: 145, h: 170 },
      { id: 'a-main', label: 'A MAIN', kind: 'choke', x: 725, y: 500, w: 145, h: 170 }
    ],
    walls: [
      // Outer map boundary
      ...rectWalls(40, 30, 920, 940),
      // B Site Boathouse & Lane cover blocks
      ...rectWalls(145, 225, 65, 58),
      ...rectWalls(250, 290, 52, 46),
      // Divider between B Site and Market/Mid
      seg(340, 145, 340, 250),
      seg(340, 320, 340, 445),
      // Market walls
      seg(275, 445, 395, 445),
      seg(395, 445, 395, 510),
      // Mid central fountain / pizza box obstacle
      ...rectWalls(465, 435, 72, 72),
      // Catwalk / Tree wall
      seg(615, 240, 615, 420),
      seg(615, 420, 675, 420),
      // A Site Generator & Dice boxes
      ...rectWalls(715, 245, 56, 56),
      ...rectWalls(815, 295, 52, 50),
      // A Main choke walls
      seg(675, 485, 675, 670),
      seg(675, 485, 755, 485),
      seg(845, 485, 920, 485),
      // B Main choke walls
      seg(315, 485, 315, 675),
      seg(80, 485, 165, 485),
      seg(250, 485, 315, 485),
      // Mid Tiles & Bottom Mid pillar
      ...rectWalls(445, 650, 110, 42),
      // Defender Spawn dividers
      seg(335, 120, 430, 120),
      seg(570, 120, 665, 120)
    ],
    callouts: [
      { name: 'B BOATHOUSE', x: 178, y: 196 },
      { name: 'B LANE', x: 245, y: 268 },
      { name: 'MARKET', x: 345, y: 412 },
      { name: 'MID LINK', x: 495, y: 318 },
      { name: 'CATWALK', x: 585, y: 380 },
      { name: 'A TREE', x: 645, y: 332 },
      { name: 'A HEAVEN', x: 780, y: 162 },
      { name: 'A GENERATOR', x: 742, y: 274 },
      { name: 'B MAIN', x: 200, y: 585 },
      { name: 'MID TILES', x: 412, y: 590 },
      { name: 'A MAIN', x: 798, y: 585 },
      { name: 'A LOBBY', x: 795, y: 760 },
      { name: 'B LOBBY', x: 205, y: 760 }
    ]
  },
  haven: {
    id: 'haven',
    name: 'HAVEN',
    subtitle: 'Three-Site Bhutan Monastery • C-Long & A-Long Sniper Lanes',
    bounds: { width: 1000, height: 1000 },
    rotationSecondsAB: 16.0,
    zones: [
      { id: 'def-spawn', label: 'DEFENDER SPAWN', kind: 'spawn', x: 350, y: 38, w: 300, h: 75, accent: '#00AEEF' },
      { id: 'atk-spawn', label: 'ATTACKER SPAWN', kind: 'spawn', x: 350, y: 885, w: 300, h: 75, accent: '#FF3B5C' },
      { id: 'site-c', label: 'C SITE', kind: 'site', x: 85, y: 185, w: 195, h: 210, accent: '#38BDF8' },
      { id: 'site-b', label: 'B SITE', kind: 'site', x: 405, y: 255, w: 190, h: 175, accent: '#A855F7' },
      { id: 'site-a', label: 'A SITE', kind: 'site', x: 720, y: 185, w: 195, h: 210, accent: '#38BDF8' },
      { id: 'garage', label: 'GARAGE', kind: 'mid', x: 285, y: 425, w: 115, h: 150, accent: '#FFB800' },
      { id: 'c-long', label: 'C LONG', kind: 'choke', x: 95, y: 485, w: 110, h: 250 },
      { id: 'a-long', label: 'A LONG', kind: 'choke', x: 795, y: 485, w: 110, h: 250 }
    ],
    walls: [
      ...rectWalls(40, 30, 920, 940),
      // C Site center box + back plat
      ...rectWalls(155, 265, 58, 56),
      // C Long corridor wall
      seg(220, 415, 220, 740),
      // Garage walls
      seg(290, 395, 290, 585),
      seg(395, 420, 395, 585),
      // B Site center pillar & doors
      ...rectWalls(472, 315, 56, 52),
      seg(400, 240, 455, 240),
      seg(545, 240, 600, 240),
      // Mid Courtyard cover
      ...rectWalls(455, 540, 90, 44),
      // A Short / Sewers divider
      seg(615, 385, 615, 625),
      seg(615, 470, 710, 470),
      // A Long corridor wall
      seg(775, 415, 775, 740),
      // A Site tower box
      ...rectWalls(790, 265, 54, 54)
    ],
    callouts: [
      { name: 'C PLAT', x: 140, y: 215 },
      { name: 'C LONG', x: 145, y: 610 },
      { name: 'GARAGE', x: 342, y: 498 },
      { name: 'B SITE', x: 500, y: 295 },
      { name: 'MID WINDOW', x: 500, y: 475 },
      { name: 'A SEWERS', x: 675, y: 550 },
      { name: 'A SHORT', x: 680, y: 390 },
      { name: 'A HEAVEN', x: 850, y: 170 },
      { name: 'A LONG', x: 848, y: 610 }
    ]
  },
  bind: {
    id: 'bind',
    name: 'BIND',
    subtitle: 'One-Way Teleporters • Zero-Mid High-Utility Execute Lab',
    bounds: { width: 1000, height: 1000 },
    rotationSecondsAB: 11.2,
    zones: [
      { id: 'def-spawn', label: 'DEFENDER SPAWN', kind: 'spawn', x: 350, y: 38, w: 300, h: 75, accent: '#00AEEF' },
      { id: 'atk-spawn', label: 'ATTACKER SPAWN', kind: 'spawn', x: 350, y: 885, w: 300, h: 75, accent: '#FF3B5C' },
      { id: 'site-b', label: 'B SITE', kind: 'site', x: 115, y: 185, w: 230, h: 220, accent: '#38BDF8' },
      { id: 'site-a', label: 'A SITE', kind: 'site', x: 655, y: 185, w: 230, h: 220, accent: '#38BDF8' },
      { id: 'hookah', label: 'B WINDOW (HOOKAH)', kind: 'mid', x: 300, y: 455, w: 125, h: 135, accent: '#FFB800' },
      { id: 'lamps', label: 'A LAMPS (U-HALL)', kind: 'mid', x: 565, y: 300, w: 95, h: 145, accent: '#A855F7' },
      { id: 'b-long', label: 'B LONG', kind: 'choke', x: 110, y: 480, w: 120, h: 245 },
      { id: 'showers', label: 'A SHOWERS', kind: 'choke', x: 810, y: 465, w: 110, h: 245 }
    ],
    walls: [
      ...rectWalls(40, 30, 920, 940),
      // B Site Tube container
      ...rectWalls(200, 265, 68, 56),
      // B Long wall + Teleporter room
      seg(245, 430, 245, 725),
      ...rectWalls(445, 360, 88, 120),
      // Hookah corridor
      seg(305, 455, 415, 455),
      seg(415, 455, 415, 600),
      // A Lamps & A Short
      seg(560, 280, 560, 485),
      seg(560, 485, 650, 485),
      // A Site Truck & Triple boxes
      ...rectWalls(705, 270, 62, 54),
      ...rectWalls(795, 220, 48, 46),
      // Showers corridor
      seg(800, 430, 800, 710),
      // Bottom Attackers divider
      ...rectWalls(445, 665, 110, 50)
    ],
    callouts: [
      { name: 'B ELBOW', x: 140, y: 170 },
      { name: 'B TUBE', x: 234, y: 294 },
      { name: 'B LONG', x: 165, y: 600 },
      { name: 'HOOKAH', x: 360, y: 520 },
      { name: 'TELEPORTER', x: 490, y: 420 },
      { name: 'A LAMPS', x: 612, y: 372 },
      { name: 'A SHORT', x: 690, y: 560 },
      { name: 'A TRUCK', x: 736, y: 298 },
      { name: 'A SHOWERS', x: 855, y: 585 }
    ]
  }
};
