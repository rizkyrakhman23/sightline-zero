import { useEffect, useMemo, useRef, type MouseEvent } from 'react';
import type { MapInfo, XY } from '../data/types';

export interface MapMarker {
  id: string;
  x: number;
  y: number;
  /** radius in game units */
  r: number;
  /** 0..1, drives colour strength */
  weight: number;
  label?: string;
  color: string;
}

export interface MapDot {
  pos: XY;
  color: string;
  hollow?: boolean;
  /** aim yaw in degrees, drawn as a short tick */
  yaw?: number | null;
  /** dot radius in pixels, default 3.2 */
  size?: number;
}

interface Props {
  info: MapInfo;
  markers?: MapMarker[];
  dots?: MapDot[];
  selected?: string | null;
  siteNames?: Record<string, string>;
  onSelect?: (id: string | null) => void;
  height?: number;
}

// Draws the map from the data alone: every 1.5 m cell where something happened in pro matches is
// filled, so walkable space appears and walls stay dark. No Riot artwork is used.
export function MapView({ info, markers = [], dots = [], selected, siteNames = {}, onSelect, height = 560 }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useMemo(() => {
    const xs = info.cells.map((c) => c[0]);
    const ys = info.cells.map((c) => c[1]);
    const minX = Math.min(...xs) * info.cell;
    const maxX = (Math.max(...xs) + 1) * info.cell;
    const minY = Math.min(...ys) * info.cell;
    const maxY = (Math.max(...ys) + 1) * info.cell;
    const b = info.bounds;
    if (!b) return { minX, maxX, minY, maxY };
    // Never frame wider than GRID's playable area.
    return {
      minX: Math.max(minX, b.min.x),
      maxX: Math.min(maxX, b.max.x),
      minY: Math.max(minY, b.min.y),
      maxY: Math.min(maxY, b.max.y)
    };
  }, [info]);

  const project = (w: number, h: number) => {
    const pad = 16;
    const sx = (w - pad * 2) / (frame.maxX - frame.minX);
    const sy = (h - pad * 2) / (frame.maxY - frame.minY);
    const s = Math.min(sx, sy);
    const ox = pad + (w - pad * 2 - (frame.maxX - frame.minX) * s) / 2;
    const oy = pad + (h - pad * 2 - (frame.maxY - frame.minY) * s) / 2;
    return {
      s,
      x: (x: number) => ox + (x - frame.minX) * s,
      // game y grows upward, canvas y grows downward
      y: (y: number) => oy + (frame.maxY - y) * s
    };
  };

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const dpr = window.devicePixelRatio || 1;
    const w = el.clientWidth;
    const h = el.clientHeight;
    el.width = w * dpr;
    el.height = h * dpr;
    const ctx = el.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const p = project(w, h);

    // silhouette
    const maxN = Math.max(...info.cells.map((c) => c[2]));
    const size = Math.max(1, info.cell * p.s + 1);
    for (const [ix, iy, n] of info.cells) {
      const a = 0.18 + 0.32 * Math.min(1, Math.log1p(n) / Math.log1p(maxN * 0.3));
      ctx.fillStyle = `rgba(148, 163, 184, ${a})`;
      ctx.fillRect(p.x(ix * info.cell), p.y((iy + 1) * info.cell), size, size);
    }

    // spawns
    for (const [side, pos] of Object.entries(info.spawn)) {
      if (!pos) continue;
      ctx.fillStyle = side === 'attacker' ? '#f97316' : '#38bdf8';
      ctx.font = '600 11px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(side === 'attacker' ? 'ATK spawn' : 'DEF spawn', p.x(pos[0]), p.y(pos[1]));
    }

    // sites found from plant positions
    for (const s of info.sites) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x(s.x), p.y(s.y), 700 * p.s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.95)';
      ctx.font = '700 13px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(siteNames[s.id] ? `${siteNames[s.id]} site` : s.id, p.x(s.x), p.y(s.y) + 4);
    }

    // evidence dots
    for (const d of dots) {
      const x = p.x(d.pos[0]);
      const y = p.y(d.pos[1]);
      if (d.yaw !== undefined && d.yaw !== null) {
        const a = (d.yaw * Math.PI) / 180;
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 9, y - Math.sin(a) * 9);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, d.size ?? 3.2, 0, Math.PI * 2);
      if (d.hollow) {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.fillStyle = d.color;
        ctx.fill();
      }
    }

    // clusters
    for (const m of markers) {
      const x = p.x(m.x);
      const y = p.y(m.y);
      const r = Math.max(7, m.r * p.s);
      const isSel = m.id === selected;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(m.color, 0.15 + 0.45 * m.weight);
      ctx.fill();
      ctx.lineWidth = isSel ? 3 : 1.5;
      ctx.strokeStyle = isSel ? '#ffffff' : withAlpha(m.color, 0.95);
      ctx.stroke();
      if (m.label && (isSel || markers.indexOf(m) < 5)) {
        ctx.font = '700 11px ui-sans-serif, system-ui';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0b1120';
        const tw = ctx.measureText(m.label).width + 8;
        ctx.fillRect(x - tw / 2, y - r - 17, tw, 15);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(m.label, x, y - r - 6);
      }
    }
  });

  const onClick = (ev: MouseEvent<HTMLCanvasElement>) => {
    if (!onSelect || !canvas.current) return;
    const rect = canvas.current.getBoundingClientRect();
    const p = project(rect.width, rect.height);
    const mx = ev.clientX - rect.left;
    const my = ev.clientY - rect.top;
    let best: string | null = null;
    let bestD = Infinity;
    for (const m of markers) {
      const d = Math.hypot(p.x(m.x) - mx, p.y(m.y) - my);
      const r = Math.max(10, m.r * p.s);
      if (d <= r && d < bestD) {
        best = m.id;
        bestD = d;
      }
    }
    onSelect(best);
  };

  return (
    <canvas
      ref={canvas}
      onClick={onClick}
      className="w-full rounded-xl border border-slate-800 bg-[#070b16] cursor-crosshair"
      style={{ height }}
      role="img"
      aria-label="Map drawn from GRID positions with the selected tendencies"
    />
  );
}

function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a.toFixed(3)})`;
}
