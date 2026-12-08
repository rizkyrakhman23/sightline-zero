import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Crosshair,
  Download,
  Eye,
  FileCode2,
  Flame,
  Layers,
  Pause,
  Play,
  Radar,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Zap
} from 'lucide-react';
import { TACTICAL_MAPS, type Point } from './engine/maps';
import { BUILTIN_MATCHES, parseGridJsonl, type ScoutMatch } from './engine/gridParser';
import {
  evaluateCounterStratImpact,
  type SightlineCone,
  type SmokeOccluder
} from './engine/raycast';
import {
  buildOperatorProfile,
  detectUtilityWaste,
  generateCoachPlaybookMarkdown,
  predictOperatorBuy
} from './engine/analytics';
import { TacticalCanvas, type SandboxTool } from './components/TacticalCanvas';

const SAMPLE_GRID_JSONL = [
  JSON.stringify({
    map: 'Ascent',
    events: [
      { type: 'player-bought-item', round: 3, t: 4, player: 'Oxy-Op', agent: 'Jett', weapon: 'Operator', x: 785, y: 350, aimDeg: 88, bank: 5200, team: 'VCT Challenger' },
      { type: 'player-used-ability', round: 3, t: 7, player: 'ControllerA', agent: 'Omen', ability: 'Dark Cover', x: 790, y: 486 },
      { type: 'player-used-ability', round: 3, t: 9, player: 'ControllerB', agent: 'Omen', ability: 'Dark Cover Overlap', x: 805, y: 495 },
      { type: 'player-killed-player', round: 3, t: 11, player: 'Oxy-Op', agent: 'Jett', weapon: 'Operator', x: 785, y: 350 }
    ]
  }),
  JSON.stringify({
    map: 'Ascent',
    events: [
      { type: 'player-bought-item', round: 6, t: 5, player: 'Oxy-Op', agent: 'Jett', weapon: 'Operator', x: 498, y: 325, aimDeg: 108, bank: 5600, team: 'VCT Challenger' },
      { type: 'player-used-ability', round: 6, t: 8, player: 'InitiatorA', agent: 'Sova', ability: 'Recon Bolt', x: 430, y: 540 }
    ]
  })
].join('\n');

type RightTab = 'counter' | 'audit' | 'playbook';

export function App() {
  const [matches, setMatches] = useState<ScoutMatch[]>(BUILTIN_MATCHES);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(BUILTIN_MATCHES[0].id);
  const [selectedRoundIdx, setSelectedRoundIdx] = useState<number>(0);

  const [currentTime, setCurrentTime] = useState<number>(8);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2>(1);

  const [activeTool, setActiveTool] = useState<SandboxTool>('smoke');
  const [cloud9Utility, setCloud9Utility] = useState<SmokeOccluder[]>([]);
  const [customOpProbe, setCustomOpProbe] = useState<{ origin: Point; aimDeg: number } | null>(null);

  const [showRaycast, setShowRaycast] = useState<boolean>(true);
  const [showGhostTrails, setShowGhostTrails] = useState<boolean>(true);
  const [showEnemyUtil, setShowEnemyUtil] = useState<boolean>(true);
  const [showCallouts, setShowCallouts] = useState<boolean>(true);

  const [rightTab, setRightTab] = useState<RightTab>('counter');
  const [simBank, setSimBank] = useState<number>(5200);
  const [copiedPlaybook, setCopiedPlaybook] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const match = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) ?? matches[0],
    [matches, selectedMatchId]
  );
  const map = TACTICAL_MAPS[match.mapId];
  const round = match.rounds[Math.min(selectedRoundIdx, match.rounds.length - 1)] ?? match.rounds[0];

  // Auto-playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setCurrentTime((prev) => (prev >= 95 ? 0 : Number((prev + 0.5 * playSpeed).toFixed(1))));
    }, 100);
    return () => window.clearInterval(id);
  }, [isPlaying, playSpeed]);

  const opCone: SightlineCone | null = useMemo(() => {
    if (customOpProbe) {
      return {
        origin: customOpProbe.origin,
        aimAngleRad: (customOpProbe.aimDeg * Math.PI) / 180,
        fovRad: (44 * Math.PI) / 180,
        maxRange: 560
      };
    }
    if (!round.operatorSetup) return null;
    return {
      origin: { x: round.operatorSetup.x, y: round.operatorSetup.y },
      aimAngleRad: (round.operatorSetup.aimDeg * Math.PI) / 180,
      fovRad: (round.operatorSetup.fovDeg * Math.PI) / 180,
      maxRange: 560
    };
  }, [customOpProbe, round]);

  const enemySmokes: SmokeOccluder[] = useMemo(
    () =>
      round.abilities
        .filter((a) => a.kind === 'smoke' && currentTime >= a.t - 1 && currentTime <= a.t + a.durationSec + 5)
        .map((a) => ({
          id: a.id,
          x: a.x,
          y: a.y,
          radius: a.radius,
          owner: 'enemy',
          kind: 'smoke',
          label: a.ability
        })),
    [round, currentTime]
  );

  const impact = useMemo(() => {
    if (!opCone) return null;
    return evaluateCounterStratImpact(opCone, map.walls, [], cloud9Utility);
  }, [opCone, map.walls, cloud9Utility]);

  const profile = useMemo(() => buildOperatorProfile(match), [match]);
  const wasteFindings = useMemo(() => detectUtilityWaste(match), [match]);
  const ecoPrediction = useMemo(() => predictOperatorBuy(simBank, profile), [simBank, profile]);

  const playbookMd = useMemo(
    () =>
      generateCoachPlaybookMarkdown({
        match,
        profile,
        findings: wasteFindings,
        roundNumber: round.roundNumber,
        impact,
        cloud9Utility,
        economyPrediction: ecoPrediction
      }),
    [match, profile, wasteFindings, round.roundNumber, impact, cloud9Utility, ecoPrediction]
  );

  const handleSelectMatch = (id: string) => {
    setSelectedMatchId(id);
    setSelectedRoundIdx(0);
    setCloud9Utility([]);
    setCustomOpProbe(null);
    setCurrentTime(8);
    setIsPlaying(false);
  };

  const handleSelectRound = (idx: number) => {
    setSelectedRoundIdx(idx);
    setCloud9Utility([]);
    setCustomOpProbe(null);
    const targetRound = match.rounds[idx];
    setCurrentTime(targetRound?.operatorSetup ? Math.max(4, targetRound.operatorSetup.t + 2) : 8);
  };

  const handleMapClick = (pt: Point) => {
    if (activeTool === 'probe') {
      const aimDeg = opCone
        ? Math.round((Math.atan2(500 - pt.y, 500 - pt.x) * 180) / Math.PI)
        : 90;
      setCustomOpProbe({ origin: pt, aimDeg });
      return;
    }

    const newUtil: SmokeOccluder = {
      id: `c9-${activeTool}-${Date.now()}`,
      x: pt.x,
      y: pt.y,
      radius: activeTool === 'smoke' ? 58 : 42,
      owner: 'cloud9',
      kind: activeTool
    };
    setCloud9Utility((prev) => [...prev, newUtil]);
  };

  const handleAutoCounter = () => {
    if (!opCone) return;
    // Place an optimal Cloud9 choke smoke 95u directly along the Operator's aim vector + pop-flash
    const sx = Math.max(80, Math.min(920, opCone.origin.x + Math.cos(opCone.aimAngleRad) * 95));
    const sy = Math.max(80, Math.min(920, opCone.origin.y + Math.sin(opCone.aimAngleRad) * 95));
    const fx = Math.max(80, Math.min(920, opCone.origin.x + Math.cos(opCone.aimAngleRad + 0.12) * 145));
    const fy = Math.max(80, Math.min(920, opCone.origin.y + Math.sin(opCone.aimAngleRad + 0.12) * 145));

    setCloud9Utility([
      { id: `auto-smoke-${Date.now()}`, x: sx, y: sy, radius: 58, owner: 'cloud9', kind: 'smoke' },
      { id: `auto-flash-${Date.now() + 1}`, x: fx, y: fy, radius: 40, owner: 'cloud9', kind: 'flash' }
    ]);
  };

  const handleGridFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseGridJsonl(String(reader.result ?? ''), file.name);
        setMatches((prev) => [parsed, ...prev]);
        setSelectedMatchId(parsed.id);
        setSelectedRoundIdx(0);
        setCloud9Utility([]);
        setCustomOpProbe(null);
        setUploadNotice(`Loaded ${parsed.rawEventCount} GRID events across ${parsed.rounds.length} round(s) from ${file.name}`);
      } catch (err) {
        setUploadNotice(`GRID Parse Error: ${err instanceof Error ? err.message : 'Invalid file'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadSampleGrid = () => {
    const blob = new Blob([SAMPLE_GRID_JSONL], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cloud9-grid-ascent-sample.jsonl';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPlaybook = async () => {
    try {
      await navigator.clipboard.writeText(playbookMd);
      setCopiedPlaybook(true);
      setTimeout(() => setCopiedPlaybook(false), 2000);
    } catch {
      setCopiedPlaybook(false);
    }
  };

  const handleDownloadPlaybook = () => {
    const blob = new Blob([playbookMd], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cloud9-antistrat-${match.mapId}-r${round.roundNumber}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const blindedPct = impact?.blindedPercent ?? 0;

  return (
    <div className="min-h-screen bg-[#060A14] text-slate-100 flex flex-col">
      {/* Top Cloud9 x JetBrains Command Header */}
      <header className="border-b border-sky-500/20 bg-[#080E1D]/90 backdrop-blur-md px-5 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl c9-glow-btn flex items-center justify-center shadow-lg">
            <Crosshair className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black tracking-tight bg-gradient-to-r from-sky-300 via-white to-purple-300 bg-clip-text text-transparent">
                SIGHTLINE ZERO
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300">
                Cloud9 × JetBrains 2026
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/35 text-purple-300">
                VALORANT / GC Tactical Raycaster
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Real-Time 2D Visibility-Polygon Operator Profiler, GRID Utility Auditor &amp; Counter-Strat Sandbox
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jsonl,.json,.ndjson,.txt"
            onChange={handleGridFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-sky-500/35 text-xs font-semibold text-sky-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            Load GRID .jsonl
          </button>
          <button
            type="button"
            onClick={handleDownloadSampleGrid}
            className="px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5 text-purple-400" />
            Sample GRID File
          </button>
        </div>
      </header>

      {uploadNotice && (
        <div className="bg-sky-500/15 border-b border-sky-400/30 px-5 py-2 text-xs text-sky-200 flex items-center justify-between">
          <span>{uploadNotice}</span>
          <button type="button" onClick={() => setUploadNotice(null)} className="text-sky-300 underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Column Tactical Deck */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-[290px_minmax(0,1fr)_360px] gap-4 p-4 max-w-[1680px] w-full mx-auto">
        {/* LEFT RAIL: Match, Rounds, Counter-Strat Sandbox Tools & Layers */}
        <aside className="flex flex-col gap-3.5">
          {/* Match Dataset Selector */}
          <section className="c9-glass rounded-2xl p-3.5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Radar className="w-3.5 h-3.5" /> Match Intel Feed
              </h2>
              <span className="text-[10px] text-slate-400">{match.rawEventCount} events</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {matches.map((m) => {
                const active = m.id === match.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMatch(m.id)}
                    className={`text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'bg-sky-500/15 border-sky-400/60 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{m.mapId.toUpperCase()}</span>
                      <span className="text-[10px] font-semibold text-sky-300">
                        Op: {m.primaryOperator.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{m.title}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Round Selector */}
          <section className="c9-glass rounded-2xl p-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-rose-400" /> Key Operator Rounds
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {match.rounds.map((r, idx) => {
                const active = idx === selectedRoundIdx;
                return (
                  <button
                    key={r.roundNumber}
                    type="button"
                    onClick={() => handleSelectRound(idx)}
                    className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-rose-500/15 border-rose-400/60 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>R{r.roundNumber}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded ${
                          r.enemySide === 'DEF' ? 'bg-sky-500/20 text-sky-300' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {r.enemySide}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {r.operatorSetup?.callout ?? 'No Op'}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Interactive Cloud9 Counter-Strat Sandbox */}
          <section className="c9-glass rounded-2xl p-3.5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> C9 Counter-Strat Lab
              </h2>
              <span className="text-[10px] font-semibold text-emerald-300">{cloud9Utility.length} active</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 mb-2.5">
              {(
                [
                  { id: 'smoke', label: 'C9 Smoke', desc: 'Blocks Raycast', color: 'sky' },
                  { id: 'flash', label: 'Pop-Flash', desc: 'LOS Blind Check', color: 'amber' },
                  { id: 'recon', label: 'Recon Dart', desc: 'Sonar Reveal', color: 'emerald' },
                  { id: 'probe', label: 'Move Op', desc: 'Test Angle', color: 'rose' }
                ] as const
              ).map((tool) => {
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setActiveTool(tool.id)}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-white shadow-[0_0_12px_rgba(0,174,239,0.25)]'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{tool.label}</div>
                    <div className="text-[10px] text-slate-400">{tool.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleAutoCounter}
                className="flex-1 py-2 px-3 rounded-xl c9-glow-btn text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> Auto-Counter Op
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloud9Utility([]);
                  setCustomOpProbe(null);
                }}
                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                title="Clear sandbox"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* Tactical Overlay Toggles */}
          <section className="c9-glass rounded-2xl p-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-purple-400" /> Telemetry Layers
            </h2>
            <div className="flex flex-col gap-1.5 text-xs">
              {[
                { label: 'Operator Raycast Polygon', val: showRaycast, set: setShowRaycast },
                { label: 'Multi-Round Ghost Trails', val: showGhostTrails, set: setShowGhostTrails },
                { label: 'Enemy GRID Utility Blasts', val: showEnemyUtil, set: setShowEnemyUtil },
                { label: 'Map Callout Labels', val: showCallouts, set: setShowCallouts }
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/50 border border-slate-800/80 cursor-pointer"
                >
                  <span className="text-slate-300">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.val}
                    onChange={(e) => item.set(e.target.checked)}
                    className="accent-sky-400 w-3.5 h-3.5"
                  />
                </label>
              ))}
            </div>
          </section>
        </aside>

        {/* CENTERPIECE: 60FPS Spatial Raycast Tactical Canvas + Scrubber */}
        <section className="flex flex-col gap-3">
          <TacticalCanvas
            map={map}
            match={match}
            round={round}
            currentTime={currentTime}
            activeTool={activeTool}
            cloud9Utility={cloud9Utility}
            opCone={opCone}
            impact={impact}
            showRaycast={showRaycast}
            showGhostTrails={showGhostTrails}
            showEnemyUtil={showEnemyUtil}
            showCallouts={showCallouts}
            onMapClick={handleMapClick}
            onRemoveUtility={(id) => setCloud9Utility((prev) => prev.filter((u) => u.id !== id))}
          />

          {/* Round Playback Scrubber & Live Round Summary */}
          <div className="c9-glass rounded-2xl p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="w-9 h-9 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 flex items-center justify-center text-sky-300 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setPlaySpeed((s) => (s === 1 ? 2 : 1))}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
              >
                {playSpeed}x
              </button>
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span className="text-sky-300">ROUND {round.roundNumber} TIMELINE SCRUBBER</span>
                  <span className="font-mono text-white">
                    0:{String(Math.floor(currentTime)).padStart(2, '0')}s / 1:35s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={95}
                  step={0.5}
                  value={currentTime}
                  onChange={(e) => setCurrentTime(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2">
              <span className="text-slate-300">
                <strong className="text-amber-300">Round Intel:</strong> {round.summary}
              </span>
              <span className="text-[11px] text-slate-400">
                Active Enemy Smokes: <strong className="text-purple-300">{enemySmokes.length}</strong>
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT RAIL: Counter-Strat Impact, Operator/Utility Audit & Coach Playbook */}
        <aside className="c9-glass rounded-2xl p-3.5 flex flex-col gap-3 max-h-[820px] overflow-y-auto">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800 text-xs font-bold">
            {[
              { id: 'counter', label: 'Counter-Strat' },
              { id: 'audit', label: 'Op & Util' },
              { id: 'playbook', label: 'Playbook' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRightTab(t.id as RightTab)}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  rightTab === t.id
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: LIVE RAYCAST COUNTER-STRAT IMPACT */}
          {rightTab === 'counter' && (
            <div className="flex flex-col gap-3">
              {/* Sightline Blinded Gauge */}
              <div className="rounded-xl p-3.5 bg-slate-950/75 border border-sky-500/25">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-sky-400" /> Op Sightline Neutralized
                  </span>
                  <span
                    className={`text-2xl font-black font-mono ${
                      blindedPct >= 65
                        ? 'text-emerald-400'
                        : blindedPct >= 30
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {blindedPct.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden mb-2.5">
                  <div
                    className={`h-full transition-all duration-300 ${
                      blindedPct >= 65
                        ? 'bg-gradient-to-r from-sky-400 to-emerald-400'
                        : blindedPct >= 30
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, blindedPct)}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                    <div className="text-slate-400">Flash Disruption</div>
                    <div className={`font-bold mt-0.5 ${impact?.flashDisrupted ? 'text-amber-300' : 'text-slate-500'}`}>
                      {impact?.flashDisrupted ? '✓ DIRECT LOS BLIND' : 'Not in LOS'}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                    <div className="text-slate-400">Recon Sonar Tag</div>
                    <div className={`font-bold mt-0.5 ${impact?.reconSpotted ? 'text-emerald-300' : 'text-slate-500'}`}>
                      {impact?.reconSpotted ? '✓ OP SPOTTED' : 'Unspotted'}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                  {blindedPct >= 65
                    ? 'Strong counter-setup! Cloud9 utility slices the Operator corridor safely for entry duelists.'
                    : 'Click on the crimson sightline corridor to drop a Cloud9 Smoke or press "Auto-Counter Op".'}
                </p>
              </div>

              {/* Next-Round Economy Operator Predictor */}
              <div className="rounded-xl p-3.5 bg-slate-950/75 border border-purple-500/25">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" /> Economy Op-Buy Predictor
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      ecoPrediction.riskTier === 'CRITICAL'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                        : ecoPrediction.riskTier === 'ELEVATED'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    }`}
                  >
                    {ecoPrediction.probabilityPct}% {ecoPrediction.riskTier}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-400">Projected Enemy Bank ({profile.player})</span>
                  <span className="font-mono font-bold text-white">${simBank.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min={2400}
                  max={7200}
                  step={100}
                  value={simBank}
                  onChange={(e) => setSimBank(Number(e.target.value))}
                  className="w-full accent-purple-400 cursor-pointer mb-2"
                />
                <p className="text-[11px] text-slate-300 leading-relaxed">{ecoPrediction.recommendation}</p>
              </div>

              {/* Live Polygon Area Telemetry */}
              {impact && (
                <div className="rounded-xl p-3 bg-slate-900/60 border border-slate-800 text-[11px] flex flex-col gap-1">
                  <div className="font-bold text-slate-300 uppercase tracking-wider text-[10px] mb-0.5">
                    Computational Geometry Telemetry
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Baseline Lethal Cone Area:</span>
                    <span className="font-mono text-slate-200">{Math.round(impact.baselineArea).toLocaleString()} u²</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Post-Counter Cone Area:</span>
                    <span className="font-mono text-sky-300">{Math.round(impact.counteredArea).toLocaleString()} u²</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Map Avg A↔B Rotation:</span>
                    <span className="font-mono text-amber-300">{profile.avgRotationSec}s</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: OPERATOR TENDENCY PROFILER & UTILITY WASTE AUDIT */}
          {rightTab === 'audit' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl p-3.5 bg-slate-950/75 border border-rose-500/25">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" /> Operator Tendency Profile
                  </span>
                  <span className="text-[11px] font-bold text-white">
                    {profile.player} ({profile.agent})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Op Buy (Bank ≥ $4.7k)</div>
                    <div className="text-base font-black text-rose-400">{profile.opBuyRateWhenRichPct}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Avg Early Peek</div>
                    <div className="text-base font-black text-amber-300">0:0{profile.avgEarlyPeekSec}s</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">First-Blood Conv.</div>
                    <div className="text-base font-black text-sky-300">{profile.firstBloodRatePct}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Post-Shot Reposition</div>
                    <div className="text-base font-black text-purple-300">{profile.repositionRatePct}%</div>
                  </div>
                </div>

                <div className="mt-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Favorite Sniper Corridors (Click to jump)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.favoriteAngles.map((a) => (
                      <button
                        key={a.callout}
                        type="button"
                        onClick={() => {
                          const idx = match.rounds.findIndex((r) => r.roundNumber === a.roundNumber);
                          if (idx >= 0) handleSelectRound(idx);
                        }}
                        className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-[11px] font-semibold text-rose-200 cursor-pointer"
                      >
                        {a.callout} (R{a.roundNumber})
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Utility Overlap & Waste Findings */}
              <div className="rounded-xl p-3.5 bg-slate-950/75 border border-amber-500/25">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" /> Utility Overlap &amp; Waste Audit
                  </span>
                  <span className="text-[10px] font-bold text-amber-200">{wasteFindings.length} findings</span>
                </div>
                <div className="flex flex-col gap-2">
                  {wasteFindings.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        const idx = match.rounds.findIndex((r) => r.roundNumber === w.roundNumber);
                        if (idx >= 0) handleSelectRound(idx);
                      }}
                      className="text-left p-2.5 rounded-xl bg-slate-900/85 hover:bg-slate-900 border border-slate-800 hover:border-amber-400/40 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${w.severity === 'HIGH' ? 'text-rose-400' : 'text-amber-300'}`}
                        />
                        <span>{w.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{w.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: COACH PLAYBOOK EXPORT */}
          {rightTab === 'playbook' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyPlaybook}
                  className="flex-1 py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-bold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedPlaybook ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                  {copiedPlaybook ? 'Copied Briefing!' : 'Copy Playbook'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPlaybook}
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> .MD
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 font-mono whitespace-pre-wrap leading-relaxed max-h-[540px] overflow-y-auto">
                {playbookMd}
              </pre>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}

export default App;
