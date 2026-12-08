import React, { useEffect, useRef, useState } from 'react';
import type { Point, TacticalMap } from '../engine/maps';
import type { RoundData, ScoutMatch } from '../engine/gridParser';
import { interpolateTrail } from '../engine/gridParser';
import type { RaycastImpact, SightlineCone, SmokeOccluder } from '../engine/raycast';

export type SandboxTool = 'smoke' | 'flash' | 'recon' | 'probe';

interface TacticalCanvasProps {
  map: TacticalMap;
  match: ScoutMatch;
  round: RoundData;
  currentTime: number;
  activeTool: SandboxTool;
  cloud9Utility: SmokeOccluder[];
  opCone: SightlineCone | null;
  impact: RaycastImpact | null;
  showRaycast: boolean;
  showGhostTrails: boolean;
  showEnemyUtil: boolean;
  showCallouts: boolean;
  onMapClick: (pt: Point) => void;
  onRemoveUtility: (id: string) => void;
}

const ROLE_COLORS: Record<string, string> = {
  operator: '#FF3B5C',
  duelist: '#FB7185',
  controller: '#C084FC',
  initiator: '#FBBF24',
  sentinel: '#34D399'
};

export const TacticalCanvas: React.FC<TacticalCanvasProps> = ({
  map,
  match,
  round,
  currentTime,
  activeTool,
  cloud9Utility,
  opCone,
  impact,
  showRaycast,
  showGhostTrails,
  showEnemyUtil,
  showCallouts,
  onMapClick,
  onRemoveUtility
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverPt, setHoverPt] = useState<Point | null>(null);

  const toMapCoords = (e: React.MouseEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 500, y: 500 };
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1000;
    const y = ((e.clientY - rect.top) / rect.height) * 1000;
    return {
      x: Math.max(45, Math.min(955, x)),
      y: Math.max(35, Math.min(965, y))
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let pulse = 0;

    const draw = () => {
      pulse += 0.04;
      const w = canvas.width;
      const h = canvas.height;
      const sx = w / 1000;
      const sy = h / 1000;

      ctx.clearRect(0, 0, w, h);

      // Deep tactical slate background
      ctx.fillStyle = '#070D1B';
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural radar grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= 1000; gx += 50) {
        ctx.beginPath();
        ctx.moveTo(gx * sx, 0);
        ctx.lineTo(gx * sx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 1000; gy += 50) {
        ctx.beginPath();
        ctx.moveTo(0, gy * sy);
        ctx.lineTo(w, gy * sy);
        ctx.stroke();
      }

      // Draw Zones (Sites, Mid, Spawns, Chokes)
      for (const z of map.zones) {
        const fill =
          z.kind === 'site'
            ? 'rgba(0, 174, 239, 0.09)'
            : z.kind === 'mid'
              ? 'rgba(168, 85, 247, 0.08)'
              : z.kind === 'spawn'
                ? 'rgba(148, 163, 184, 0.06)'
                : 'rgba(255, 184, 0, 0.05)';
        ctx.fillStyle = fill;
        ctx.fillRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);

        ctx.strokeStyle =
          z.kind === 'site'
            ? 'rgba(56, 189, 248, 0.35)'
            : z.kind === 'mid'
              ? 'rgba(192, 132, 252, 0.25)'
              : 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = z.kind === 'site' ? 1.5 : 1;
        ctx.setLineDash(z.kind === 'site' ? [6, 4] : []);
        ctx.strokeRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);
        ctx.setLineDash([]);

        ctx.fillStyle = z.kind === 'site' ? 'rgba(125, 211, 252, 0.65)' : 'rgba(148, 163, 184, 0.35)';
        ctx.font = z.kind === 'site' ? '700 13px Inter, sans-serif' : '600 10px Inter, sans-serif';
        ctx.fillText(z.label, (z.x + 10) * sx, (z.y + 20) * sy);
      }

      // Multi-round Ghost Trails (subtle historical paths across all rounds)
      if (showGhostTrails) {
        for (const r of match.rounds) {
          const isCurrent = r.roundNumber === round.roundNumber;
          for (const tr of r.ghostTrails) {
            if (tr.keyframes.length < 2) continue;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(tr.keyframes[0].x * sx, tr.keyframes[0].y * sy);
            for (let i = 1; i < tr.keyframes.length; i++) {
              ctx.lineTo(tr.keyframes[i].x * sx, tr.keyframes[i].y * sy);
            }
            const baseCol = ROLE_COLORS[tr.role] ?? '#94A3B8';
            ctx.strokeStyle = baseCol;
            ctx.globalAlpha = isCurrent ? 0.65 : 0.18;
            ctx.lineWidth = isCurrent ? 2.4 : 1.3;
            ctx.setLineDash(isCurrent ? [] : [5, 5]);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Raycasted Operator Sightline Polygons (Baseline vs Countered!)
      if (showRaycast && opCone && impact) {
        // 1. Original uncountered lethal zone (ghosted dashed crimson)
        if (impact.baselinePolygon.length >= 3) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(impact.baselinePolygon[0].x * sx, impact.baselinePolygon[0].y * sy);
          for (let i = 1; i < impact.baselinePolygon.length; i++) {
            ctx.lineTo(impact.baselinePolygon[i].x * sx, impact.baselinePolygon[i].y * sy);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(255, 59, 92, 0.08)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 59, 92, 0.35)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }

        // 2. Active post-counter-smoke lethal zone (bright glowing crimson)
        if (impact.counteredPolygon.length >= 3) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(impact.counteredPolygon[0].x * sx, impact.counteredPolygon[0].y * sy);
          for (let i = 1; i < impact.counteredPolygon.length; i++) {
            ctx.lineTo(impact.counteredPolygon[i].x * sx, impact.counteredPolygon[i].y * sy);
          }
          ctx.closePath();
          const grad = ctx.createRadialGradient(
            opCone.origin.x * sx,
            opCone.origin.y * sy,
            10,
            opCone.origin.x * sx,
            opCone.origin.y * sy,
            opCone.maxRange * sx
          );
          grad.addColorStop(0, 'rgba(255, 59, 92, 0.44)');
          grad.addColorStop(0.65, 'rgba(255, 59, 92, 0.19)');
          grad.addColorStop(1, 'rgba(255, 59, 92, 0.03)');
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 59, 92, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Enemy Utility Events (from GRID match round)
      if (showEnemyUtil) {
        for (const ab of round.abilities) {
          const active = currentTime >= ab.t - 2 && currentTime <= ab.t + ab.durationSec + 6;
          ctx.save();
          ctx.globalAlpha = active ? 0.92 : 0.3;
          if (ab.kind === 'smoke') {
            ctx.beginPath();
            ctx.arc(ab.x * sx, ab.y * sy, ab.radius * sx, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
            ctx.fill();
            ctx.strokeStyle = '#C084FC';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([5, 3]);
            ctx.stroke();
          } else if (ab.kind === 'flash') {
            ctx.beginPath();
            ctx.arc(ab.x * sx, ab.y * sy, (16 + Math.sin(pulse * 2) * 3) * sx, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.fill();
            ctx.strokeStyle = '#FBBF24';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          } else if (ab.kind === 'recon') {
            ctx.beginPath();
            ctx.arc(ab.x * sx, ab.y * sy, ab.radius * sx * (0.65 + (Math.sin(pulse) + 1) * 0.18), 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(ab.x * sx, ab.y * sy, ab.radius * sx, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(249, 115, 22, 0.24)';
            ctx.fill();
            ctx.strokeStyle = '#FB923C';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.fillStyle = '#E2E8F0';
          ctx.font = '600 9px Inter, sans-serif';
          ctx.fillText(`${ab.ability} (${ab.t}s)`, (ab.x - 36) * sx, (ab.y - ab.radius - 6) * sy);
          ctx.restore();
        }
      }

      // Map Structural Walls (crisp neon-edged architectural geometry)
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.shadowColor = 'rgba(0, 174, 239, 0.5)';
      ctx.shadowBlur = 6;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const wall of map.walls) {
        ctx.beginPath();
        ctx.moveTo(wall.a.x * sx, wall.a.y * sy);
        ctx.lineTo(wall.b.x * sx, wall.b.y * sy);
        ctx.stroke();
      }
      ctx.restore();

      // Cloud9 Interactive Counter-Strat Sandbox Utility
      for (const u of cloud9Utility) {
        ctx.save();
        if (u.kind === 'smoke') {
          const grad = ctx.createRadialGradient(u.x * sx, u.y * sy, 6, u.x * sx, u.y * sy, u.radius * sx);
          grad.addColorStop(0, 'rgba(0, 174, 239, 0.58)');
          grad.addColorStop(0.8, 'rgba(0, 174, 239, 0.34)');
          grad.addColorStop(1, 'rgba(0, 174, 239, 0.12)');
          ctx.beginPath();
          ctx.arc(u.x * sx, u.y * sy, u.radius * sx, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 10px Inter, sans-serif';
          ctx.fillText('C9 SMOKE', (u.x - 28) * sx, (u.y + 4) * sy);
        } else if (u.kind === 'flash') {
          const r = (18 + Math.sin(pulse * 2.5) * 4) * sx;
          ctx.beginPath();
          ctx.arc(u.x * sx, u.y * sy, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 184, 0, 0.45)';
          ctx.fill();
          ctx.strokeStyle = '#FFD166';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          // LOS beam to Op if flash disrupted
          if (opCone && impact?.flashDisrupted) {
            ctx.beginPath();
            ctx.moveTo(u.x * sx, u.y * sy);
            ctx.lineTo(opCone.origin.x * sx, opCone.origin.y * sy);
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
            ctx.setLineDash([4, 3]);
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.fillStyle = '#FEF08A';
          ctx.font = '700 10px Inter, sans-serif';
          ctx.fillText('C9 FLASH', (u.x - 24) * sx, (u.y - 22) * sy);
        } else if (u.kind === 'recon') {
          const sonar = ((pulse * 22) % 95) * sx;
          ctx.beginPath();
          ctx.arc(u.x * sx, u.y * sy, sonar, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(u.x * sx, u.y * sy, 12 * sx, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(52, 211, 153, 0.45)';
          ctx.fill();
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#A7F3D0';
          ctx.font = '700 10px Inter, sans-serif';
          ctx.fillText('C9 RECON', (u.x - 26) * sx, (u.y - 16) * sy);
        }
        ctx.restore();
      }

      // Animated Ghost Trail Player Markers at currentTime
      for (const tr of round.ghostTrails) {
        const pos = interpolateTrail(tr.keyframes, currentTime);
        const col = ROLE_COLORS[tr.role] ?? '#94A3B8';
        ctx.save();
        ctx.beginPath();
        ctx.arc(pos.x * sx, pos.y * sy, tr.role === 'operator' ? 11 : 8, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 10px Inter, sans-serif';
        ctx.fillText(`${tr.player} (${tr.agent})`, (pos.x + 14) * sx, (pos.y + 4) * sy);
        ctx.restore();
      }

      // Active Operator Raycast Origin Marker
      if (showRaycast && opCone) {
        ctx.save();
        const ring = (14 + Math.sin(pulse * 2) * 3) * sx;
        ctx.beginPath();
        ctx.arc(opCone.origin.x * sx, opCone.origin.y * sy, ring, 0, Math.PI * 2);
        ctx.strokeStyle = '#FF3B5C';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(opCone.origin.x * sx, opCone.origin.y * sy, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#FF3B5C';
        ctx.fill();

        // Aim tick
        ctx.beginPath();
        ctx.moveTo(opCone.origin.x * sx, opCone.origin.y * sy);
        ctx.lineTo(
          (opCone.origin.x + Math.cos(opCone.aimAngleRad) * 34) * sx,
          (opCone.origin.y + Math.sin(opCone.aimAngleRad) * 34) * sy
        );
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#FDA4AF';
        ctx.font = '700 10px Inter, sans-serif';
        ctx.fillText('OP SIGHTLINE', (opCone.origin.x - 36) * sx, (opCone.origin.y - 20) * sy);
        ctx.restore();
      }

      // Callout labels
      if (showCallouts) {
        ctx.save();
        ctx.font = '600 9.5px Inter, sans-serif';
        ctx.fillStyle = 'rgba(203, 213, 225, 0.58)';
        for (const c of map.callouts) {
          ctx.fillText(c.name, (c.x - 24) * sx, c.y * sy);
        }
        ctx.restore();
      }

      // Hover Placement Preview
      if (hoverPt) {
        ctx.save();
        const previewR = activeTool === 'smoke' ? 58 : activeTool === 'recon' ? 42 : 24;
        ctx.beginPath();
        ctx.arc(hoverPt.x * sx, hoverPt.y * sy, previewR * sx, 0, Math.PI * 2);
        ctx.strokeStyle =
          activeTool === 'smoke'
            ? 'rgba(0, 174, 239, 0.8)'
            : activeTool === 'flash'
              ? 'rgba(255, 184, 0, 0.85)'
              : activeTool === 'recon'
                ? 'rgba(52, 211, 153, 0.85)'
                : 'rgba(255, 59, 92, 0.85)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    map,
    match,
    round,
    currentTime,
    activeTool,
    cloud9Utility,
    opCone,
    impact,
    showRaycast,
    showGhostTrails,
    showEnemyUtil,
    showCallouts,
    hoverPt
  ]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toMapCoords(e);
    // If clicking right on an existing Cloud9 piece while not placing probe, allow quick toggle-remove with Shift
    if (e.shiftKey) {
      const hit = cloud9Utility.find((u) => Math.hypot(u.x - pt.x, u.y - pt.y) <= Math.max(26, u.radius * 0.7));
      if (hit) {
        onRemoveUtility(hit.id);
        return;
      }
    }
    onMapClick(pt);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const pt = toMapCoords(e);
    const hit = cloud9Utility.find((u) => Math.hypot(u.x - pt.x, u.y - pt.y) <= Math.max(30, u.radius));
    if (hit) {
      onRemoveUtility(hit.id);
    }
  };

  return (
    <div className="relative w-full aspect-square max-h-[640px] mx-auto rounded-2xl overflow-hidden border border-sky-400/25 shadow-[0_0_45px_rgba(0,174,239,0.14)] bg-[#070D1B]">
      <canvas
        ref={canvasRef}
        width={800}
        height={800}
        onMouseMove={(e) => setHoverPt(toMapCoords(e))}
        onMouseLeave={() => setHoverPt(null)}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        className="w-full h-full cursor-crosshair block"
      />
      <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
        <span className="px-2.5 py-1 rounded-md bg-slate-950/80 border border-sky-400/30 text-[11px] font-bold tracking-wider text-sky-300">
          {map.name} • R{round.roundNumber} ({round.enemySide})
        </span>
        <span className="px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-700 text-[11px] text-slate-300">
          Click map to drop <strong className="text-white uppercase">{activeTool}</strong> • Right-click removes
        </span>
      </div>
    </div>
  );
};
