import type { Point, Segment } from './maps.ts';

export interface SmokeOccluder {
  id: string;
  x: number;
  y: number;
  radius: number;
  owner: 'enemy' | 'cloud9';
  kind: 'smoke' | 'flash' | 'recon';
  label?: string;
}

export interface SightlineCone {
  origin: Point;
  aimAngleRad: number;
  fovRad: number;
  maxRange: number;
}

export interface RaycastImpact {
  baselinePolygon: Point[];
  counteredPolygon: Point[];
  baselineArea: number;
  counteredArea: number;
  blindedPercent: number;
  flashDisrupted: boolean;
  reconSpotted: boolean;
}

/**
 * Converts a circular smoke dome into an N-sided polygon of opaque wall segments
 * so exact ray-segment visibility intersection cuts sniper sightlines cleanly.
 */
export function smokeToSegments(x: number, y: number, radius: number, sides = 14): Segment[] {
  const segs: Segment[] = [];
  for (let i = 0; i < sides; i++) {
    const a1 = (i / sides) * Math.PI * 2;
    const a2 = ((i + 1) / sides) * Math.PI * 2;
    segs.push({
      a: { x: x + Math.cos(a1) * radius, y: y + Math.sin(a1) * radius },
      b: { x: x + Math.cos(a2) * radius, y: y + Math.sin(a2) * radius }
    });
  }
  return segs;
}

/**
 * Ray-segment intersection. Returns distance t along unit ray (dx, dy) if hit, else null.
 */
export function intersectRaySegment(
  origin: Point,
  dx: number,
  dy: number,
  seg: Segment
): number | null {
  const sx = seg.b.x - seg.a.x;
  const sy = seg.b.y - seg.a.y;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-9) return null;

  const qpx = seg.a.x - origin.x;
  const qpy = seg.a.y - origin.y;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;

  if (t >= 0 && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

/**
 * Checks if line-of-sight between two points is unobstructed by wall/smoke segments.
 */
export function hasLineOfSight(a: Point, b: Point, segments: Segment[]): boolean {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const dist = Math.hypot(vx, vy);
  if (dist < 1e-6) return true;
  const dx = vx / dist;
  const dy = vy / dist;
  for (const s of segments) {
    const t = intersectRaySegment(a, dx, dy, s);
    if (t !== null && t < dist - 1e-3) {
      return false;
    }
  }
  return true;
}

function normalizeAngleDiff(angle: number, center: number): number {
  let diff = angle - center;
  while (diff <= -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return diff;
}

/**
 * Computes an exact 2D visibility fan polygon for a directional Operator FOV cone,
 * occluded by map walls and any opaque smoke domes.
 */
export function computeVisibilityCone(
  cone: SightlineCone,
  walls: Segment[],
  smokes: SmokeOccluder[] = []
): Point[] {
  const allSegments: Segment[] = [...walls];
  for (const sm of smokes) {
    if (sm.kind !== 'smoke') continue;
    // If operator stands inside a smoke, sightline collapses to tiny 18px radius
    const d = Math.hypot(cone.origin.x - sm.x, cone.origin.y - sm.y);
    if (d < sm.radius * 0.92) {
      return [
        cone.origin,
        { x: cone.origin.x + Math.cos(cone.aimAngleRad) * 16, y: cone.origin.y + Math.sin(cone.aimAngleRad) * 16 }
      ];
    }
    allSegments.push(...smokeToSegments(sm.x, sm.y, sm.radius, 14));
  }

  const halfFov = cone.fovRad / 2;
  const relativeAngles: number[] = [];

  // Uniform dense angular fan so curved arcs & long corridors remain silky smooth
  const fanSteps = 44;
  for (let i = 0; i <= fanSteps; i++) {
    relativeAngles.push(-halfFov + (i / fanSteps) * cone.fovRad);
  }

  // Exact vertex-targeted rays (±epsilon) for razor-sharp wall corner shadows
  for (const seg of allSegments) {
    for (const pt of [seg.a, seg.b]) {
      const ang = Math.atan2(pt.y - cone.origin.y, pt.x - cone.origin.x);
      const rel = normalizeAngleDiff(ang, cone.aimAngleRad);
      if (rel >= -halfFov && rel <= halfFov) {
        relativeAngles.push(rel - 0.0005, rel, rel + 0.0005);
      }
    }
  }

  relativeAngles.sort((a, b) => a - b);

  const polygon: Point[] = [cone.origin];
  for (const rel of relativeAngles) {
    const absAng = cone.aimAngleRad + rel;
    const dx = Math.cos(absAng);
    const dy = Math.sin(absAng);
    let minT = cone.maxRange;

    for (const seg of allSegments) {
      const t = intersectRaySegment(cone.origin, dx, dy, seg);
      if (t !== null && t < minT) {
        minT = t;
      }
    }
    polygon.push({
      x: cone.origin.x + dx * minT,
      y: cone.origin.y + dy * minT
    });
  }

  return polygon;
}

/**
 * Shoelace polygon area in map-square units.
 */
export function computePolygonArea(poly: Point[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(sum) * 0.5;
}

/**
 * Evaluates how much of an enemy Operator's lethal sightline area is mathematically
 * neutralized by Cloud9 sandbox utility (Smokes, Flashes, Recon Darts).
 */
export function evaluateCounterStratImpact(
  cone: SightlineCone,
  walls: Segment[],
  enemySmokes: SmokeOccluder[],
  cloud9Utility: SmokeOccluder[]
): RaycastImpact {
  const baselinePolygon = computeVisibilityCone(cone, walls, enemySmokes);
  const counteredPolygon = computeVisibilityCone(cone, walls, [...enemySmokes, ...cloud9Utility]);

  const baselineArea = computePolygonArea(baselinePolygon);
  const counteredArea = computePolygonArea(counteredPolygon);

  let blindedPercent =
    baselineArea > 1 ? Math.max(0, Math.min(100, ((baselineArea - counteredArea) / baselineArea) * 100)) : 0;

  let flashDisrupted = false;
  let reconSpotted = false;

  for (const util of cloud9Utility) {
    const d = Math.hypot(util.x - cone.origin.x, util.y - cone.origin.y);
    if (util.kind === 'flash' && d <= 290) {
      const rel = Math.abs(normalizeAngleDiff(Math.atan2(util.y - cone.origin.y, util.x - cone.origin.x), cone.aimAngleRad));
      if (rel <= cone.fovRad * 0.72 && hasLineOfSight(cone.origin, { x: util.x, y: util.y }, walls)) {
        flashDisrupted = true;
      }
    }
    if (util.kind === 'recon' && d <= 340 && hasLineOfSight(cone.origin, { x: util.x, y: util.y }, walls)) {
      reconSpotted = true;
    }
  }

  // Direct flash into Operator's LOS adds effective blinding disruption bonus
  if (flashDisrupted) {
    blindedPercent = Math.min(100, Math.max(blindedPercent, 65) + 18);
  }

  return {
    baselinePolygon,
    counteredPolygon,
    baselineArea,
    counteredArea,
    blindedPercent: Number(blindedPercent.toFixed(1)),
    flashDisrupted,
    reconSpotted
  };
}
