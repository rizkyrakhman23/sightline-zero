// The public judge demo. It reads the aggregate bundle written by scripts/build-demo.ts: counts,
// shares, cluster centres and findings, with no round-level rows. The full app (App.tsx) is the
// same analysis run live on a local GRID copy, with every number openable down to its rounds.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ClipboardCopy, Crosshair, Eye, FileText, Info, Printer, Radar, ShieldAlert, Swords, Users } from 'lucide-react';
import type { MapInfo, Side } from './data/types';
import type { DemoLens, DemoTeam, SideView } from './engine/demo';
import type { MatchPrepModel } from './engine/matchprep';
import { abilityName, agentName } from './engine/abilities';
import { clockLabel, pct } from './engine/scout';
import { describePlace, titleCase, type PlaceContext } from './engine/report';
import { MapView, type MapDot, type MapMarker } from './components/MapView';
import { FindingList, HabitRow, Section } from './components/Findings';
import { CounterTab, HabitsTab } from './components/CounterTab';
import { MatchPrepView } from './components/MatchPrep';

interface DemoIndex {
  built: string;
  matches: number;
  teams: { id: string; name: string; league: string; series: number; maps: string[] }[];
  players: Record<string, string>;
  maps: Record<string, MapInfo>;
  preps: { us: string; them: string; file: string }[];
}

type Tab = 'prep' | 'utility' | 'operator' | 'counter' | 'habits' | 'report';

const BASE = import.meta.env.DEV ? './derived/demo' : './demo';
const LENS: Record<DemoLens, { label: string; color: string; note: string }> = {
  placeable: { label: 'Placeable setups', color: '#a78bfa', note: 'Set down by the caster, so the cast spot is where the utility sits.' },
  recon: { label: 'Recon', color: '#34d399', note: 'Where the info was gathered from.' },
  'cast-from': { label: 'Smokes, flashes, stalls (cast from)', color: '#fbbf24', note: 'GRID does not record where these land: the spots show where they were cast from.' }
};
const WINDOW_COLORS = ['#f43f5e', '#f59e0b', '#60a5fa'];

const getJson = async <T,>(path: string): Promise<T> => {
  const r = await fetch(`${BASE}/${path}`);
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
};

export function DemoApp() {
  const [index, setIndex] = useState<DemoIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [teamId, setTeamId] = useState('');
  const [team, setTeam] = useState<DemoTeam | null>(null);
  const [map, setMap] = useState('');
  const [side, setSide] = useState<Side>('defender');
  const [tab, setTab] = useState<Tab>('prep');
  const [lens, setLens] = useState<DemoLens>('placeable');
  const [selected, setSelected] = useState<string | null>(null);
  const [prep, setPrep] = useState<MatchPrepModel | null>(null);
  const [usId, setUsId] = useState('');

  useEffect(() => {
    getJson<DemoIndex>('index.json')
      .then((idx) => {
        setIndex(idx);
        const nrg = idx.teams.find((t) => t.name === 'NRG');
        setTeamId(nrg?.id ?? idx.teams[0]?.id ?? '');
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  useEffect(() => {
    if (!teamId) return;
    setTeam(null);
    getJson<DemoTeam>(`teams/${teamId}.json`).then(setTeam).catch((e) => setError(String(e.message ?? e)));
  }, [teamId]);

  const c9 = useMemo(() => (index?.teams ?? []).filter((t) => t.name === 'Cloud9' || t.name === 'Cloud9 GC'), [index]);
  const prepsForTeam = useMemo(() => (index?.preps ?? []).filter((p) => p.them === teamId), [index, teamId]);
  useEffect(() => {
    setUsId(prepsForTeam[0]?.us ?? '');
  }, [prepsForTeam]);
  useEffect(() => {
    setPrep(null);
    const p = prepsForTeam.find((x) => x.us === usId);
    if (p) getJson<MatchPrepModel>(p.file).then(setPrep).catch(() => setPrep(null));
  }, [prepsForTeam, usId]);

  const maps = team ? Object.keys(team.maps).sort((a, b) => (sizeOf(team, b) - sizeOf(team, a))) : [];
  useEffect(() => {
    if (maps.length && !maps.includes(map)) setMap(maps[0]);
  }, [maps.join(), map]);
  useEffect(() => setSelected(null), [teamId, map, side, lens, tab]);

  if (error && !index) {
    return <Center>Demo data missing ({error}). Build it with npm run baselines and npm run demo:build.</Center>;
  }
  if (!index) return <Center>Loading the demo…</Center>;

  const info = index.maps[map];
  const view: SideView | undefined = team?.maps[map]?.[side];
  const playerName = (id: string) => index.players[id] ?? id;
  const ctx: PlaceContext = { sites: info?.sites ?? [], spawn: info?.spawn ?? {} };
  const tName = team?.name ?? '';

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 bg-[#070b16]/90 px-5 py-3 print:hidden">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <Radar className="h-5 w-5 text-sky-400" />
            <span className="text-lg font-black tracking-tight">SIGHTLINE ZERO</span>
            <span className="hidden text-xs text-slate-400 md:inline">Opponent scouting for Cloud9 from official GRID data</span>
          </div>
          <div className="ml-auto text-xs text-slate-500">
            Judge demo · {index.matches} matches analysed · built {index.built}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] space-y-4 px-5 py-4">
        <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 print:hidden">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            This public demo shows aggregate results only (counts, shares, spot centres, findings), as the GRID data license allows. The full app runs the same analysis live on
            your own GRID copy, with extra filters (full buys, pistol rounds, 2026 only) and every number openable down to the rounds behind it, with the UTC moment to find in the VOD.
          </span>
        </div>
        <section className="flex flex-wrap items-end gap-3 print:hidden">
          <Field label="Scout team">
            <select className="sel min-w-56" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
              {index.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.league} ({t.series})
                </option>
              ))}
            </select>
          </Field>
          <div className="flex gap-1">
            {c9.map((t) => (
              <button key={t.id} className={`chip ${teamId === t.id ? 'chip-on' : ''}`} onClick={() => setTeamId(t.id)}>
                <Users className="h-3.5 w-3.5" /> Self-scout {t.name}
              </button>
            ))}
          </div>
          <Field label="Map">
            <select className="sel" value={map} onChange={(e) => setMap(e.target.value)}>
              {maps.map((m) => (
                <option key={m} value={m}>
                  {titleCase(m)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Side">
            <div className="flex gap-1">
              {(['defender', 'attacker'] as Side[]).map((s) => (
                <button key={s} className={`chip ${side === s ? 'chip-on' : ''}`} onClick={() => setSide(s)}>
                  {s === 'defender' ? 'Defence' : 'Attack'}
                </button>
              ))}
            </div>
          </Field>
        </section>

        <section className="flex flex-wrap items-center gap-2 text-sm">
          {view ? (
            <span className="rounded-md bg-slate-800 px-2 py-1 text-slate-200">
              Sample: <b>{view.rounds}</b> rounds · {view.games} maps · {view.matches} matches
            </span>
          ) : (
            <span className="text-slate-400">{team ? 'Fewer than 12 rounds on this map and side.' : 'Loading team…'}</span>
          )}
          {view && view.rounds < 24 && <span className="rounded-md bg-amber-500/15 px-2 py-1 text-amber-300">Small sample: treat every number as a hint, not a rule.</span>}
          <nav className="ml-auto flex flex-wrap gap-1 print:hidden">
            <TabButton on={tab === 'prep'} onClick={() => setTab('prep')} icon={<FileText className="h-4 w-4" />} text="Match prep" />
            <TabButton on={tab === 'utility'} onClick={() => setTab('utility')} icon={<ShieldAlert className="h-4 w-4" />} text="Utility setups" />
            <TabButton on={tab === 'operator'} onClick={() => setTab('operator')} icon={<Crosshair className="h-4 w-4" />} text="Operator" />
            <TabButton on={tab === 'counter'} onClick={() => setTab('counter')} icon={<Swords className="h-4 w-4" />} text="How to beat them" />
            <TabButton on={tab === 'habits'} onClick={() => setTab('habits')} icon={<Eye className="h-4 w-4" />} text="Predictability" />
            <TabButton on={tab === 'report'} onClick={() => setTab('report')} icon={<ClipboardCopy className="h-4 w-4" />} text="Scouting report" />
          </nav>
        </section>

        {tab === 'prep' ? (
          prepsForTeam.length === 0 ? (
            <Center>
              {c9.some((t) => t.id === teamId)
                ? 'This is Cloud9: pick an opponent in Scout team to build the match prep, or open Predictability to see what opponents can read.'
                : `Match prep is built for Cloud9 against VCT Americas teams and for Cloud9 GC against Game Changers teams. ${tName} is not one of them; the other tabs still work.`}
            </Center>
          ) : (
            <div className="space-y-3">
              {prepsForTeam.length > 1 && (
                <div className="flex gap-1">
                  {prepsForTeam.map((p) => (
                    <button key={p.us} className={`chip ${usId === p.us ? 'chip-on' : ''}`} onClick={() => setUsId(p.us)}>
                      {index.teams.find((t) => t.id === p.us)?.name}
                    </button>
                  ))}
                </div>
              )}
              {prep ? <MatchPrepView model={prep} demo /> : <Center>Loading the match prep…</Center>}
            </div>
          )
        ) : !view || !info ? (
          <Center>Nothing to show for this map and side.</Center>
        ) : tab === 'utility' ? (
          <Utility view={view} info={info} ctx={ctx} lens={lens} setLens={setLens} selected={selected} setSelected={setSelected} playerName={playerName} />
        ) : tab === 'operator' ? (
          <Operator view={view} info={info} playerName={playerName} />
        ) : tab === 'counter' ? (
          <CounterTab team={tName} side={side} rounds={view.rounds} plants={view.plants} openings={view.openings} opTrade={view.opTrade} ctx={ctx} findings={view.findings.counters} playerName={playerName} />
        ) : tab === 'habits' ? (
          <HabitsTab team={tName} list={view.habits} hasBaselines={view.habits.some((h) => h.leagueTeams > 0)} />
        ) : (
          <Report title={`${tName} on ${titleCase(map)} (${side === 'defender' ? 'defence' : 'attack'})`} view={view} />
        )}

        <footer className="pt-2 text-xs leading-relaxed text-slate-500">
          Data: official GRID esports data from the Cloud9 x JetBrains hackathon repository. This page holds aggregate results only. Positions are the caster's position at the
          moment of the cast; GRID does not record where abilities land. Sites (S1, S2, S3) are found by clustering bomb plant positions. Maps are drawn from player positions,
          not from game artwork.
        </footer>
      </main>
    </div>
  );
}

function sizeOf(team: DemoTeam, map: string) {
  const m = team.maps[map];
  return (m?.defender?.rounds ?? 0) + (m?.attacker?.rounds ?? 0);
}

function Utility(props: {
  view: SideView;
  info: MapInfo;
  ctx: PlaceContext;
  lens: DemoLens;
  setLens: (l: DemoLens) => void;
  selected: string | null;
  setSelected: (s: string | null) => void;
  playerName: (id: string) => string;
}) {
  const { view, lens, ctx, selected } = props;
  const top = view.spots[lens];
  const markers: MapMarker[] = top.map((s, i) => ({ id: String(i), x: s.x, y: s.y, r: s.radius, weight: Math.min(1, s.share), label: `${abilityName(s.ability)} ${pct(s.share)}`, color: LENS[lens].color }));
  const sel = selected !== null ? top[Number(selected)] : null;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(LENS) as DemoLens[]).map((l) => (
            <button key={l} className={`chip ${lens === l ? 'chip-on' : ''}`} onClick={() => props.setLens(l)}>
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: LENS[l].color }} /> {LENS[l].label}
            </button>
          ))}
        </div>
        <MapView info={props.info} markers={markers} selected={selected} onSelect={props.setSelected} />
        <p className="text-xs text-slate-400">{LENS[lens].note}</p>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50">
          <div className="border-b border-slate-800 px-3 py-2 text-sm font-semibold">Most repeated spots</div>
          {top.length === 0 && <div className="px-3 py-6 text-sm text-slate-400">No spot repeats in 3 or more rounds.</div>}
          <ol className="max-h-[430px] overflow-auto">
            {top.map((s, i) => (
              <li key={i}>
                <button
                  className={`w-full border-t border-slate-800/70 px-3 py-2 text-left hover:bg-slate-800/50 ${selected === String(i) ? 'bg-slate-800/80' : ''}`}
                  onClick={() => props.setSelected(selected === String(i) ? null : String(i))}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100">
                      {abilityName(s.ability)} <span className="font-normal text-slate-400">· {agentName(s.agent)}</span>
                    </span>
                    <span className="text-sm font-bold text-white">{pct(s.share)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded bg-slate-800">
                    <div className="h-1.5 rounded" style={{ width: pct(Math.min(1, s.share)), background: LENS[lens].color }} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {s.rounds} of {s.agentRounds} rounds with {agentName(s.agent)} · {describePlace(s.x, s.y, ctx)} ·{' '}
                    {s.medianT < 0 ? 'buy phase' : clockLabel(s.medianT).replace(' on the round clock', ' left')}
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </div>
        {sel && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-300">
            <div className="mb-1 text-sm font-semibold text-slate-100">
              {abilityName(sel.ability)} {describePlace(sel.x, sel.y, ctx)}
            </div>
            {sel.rounds} of {sel.agentRounds} rounds ({pct(sel.share)}) within {Math.round(sel.radius / 100)} m. By player:{' '}
            {Object.entries(sel.players)
              .sort((a, b) => b[1] - a[1])
              .map(([p, n]) => `${props.playerName(p)} ${n}`)
              .join(', ')}
            . Rounds won when used: {pct(sel.winRate)}.
            <div className="mt-2 text-slate-500">The list of rounds behind this number (date, opponent, round, UTC moment) opens in the full app on a local GRID copy.</div>
          </div>
        )}
      </div>
    </div>
  );
}

function Operator({ view, info, playerName }: { view: SideView; info: MapInfo; playerName: (id: string) => string }) {
  const op = view.op;
  const [win, setWin] = useState<number | null>(null);
  const dots: MapDot[] = op.heat
    .filter((c) => win === null || c[2] === win)
    .map(([x, y, w, kill, n]) => ({ pos: [x, y], color: WINDOW_COLORS[w], hollow: !kill, size: 2.6 + Math.min(5, n * 1.2) }));
  const holders = Object.entries(op.holders).sort((a, b) => b[1] - a[1]);
  const total = op.kills + op.deaths || 1;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <button className={`chip ${win === null ? 'chip-on' : ''}`} onClick={() => setWin(null)}>All fights</button>
          {op.windows.map((w, i) => (
            <button key={w.label} className={`chip ${win === i ? 'chip-on' : ''}`} onClick={() => setWin(win === i ? null : i)}>
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: WINDOW_COLORS[i] }} /> {w.label}: {w.count} ({pct(w.count / total)})
            </button>
          ))}
          <span className="ml-2 text-slate-400">● kills with the Operator · ○ holder died · bigger = more fights in that 4 m cell</span>
        </div>
        <MapView info={info} dots={dots} />
      </div>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Rounds with an Operator" value={pct(op.buyRate)} sub={`${op.roundsWithOp} of ${op.rounds} rounds`} />
          <Stat label="Operator fights" value={String(op.kills + op.deaths)} sub={`${op.kills} kills · ${op.deaths} deaths`} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-sm">
          <div className="mb-2 font-semibold">Who holds it</div>
          {holders.length === 0 && <div className="text-slate-400">Nobody held an Operator at the end of the buy phase.</div>}
          {holders.map(([p, n]) => (
            <div key={p} className="mb-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>{playerName(p)}</span>
                <span>
                  {n} rounds ({pct(n / Math.max(1, op.roundsWithOp))})
                </span>
              </div>
              <div className="h-1.5 rounded bg-slate-800">
                <div className="h-1.5 rounded bg-rose-500" style={{ width: pct(n / Math.max(1, op.roundsWithOp)) }} />
              </div>
            </div>
          ))}
          <div className="mt-3 mb-1 font-semibold">Buys by economy</div>
          <table className="w-full text-xs text-slate-300">
            <tbody>
              {op.byEconomy.map((b) => (
                <tr key={b.label} className="border-t border-slate-800/70">
                  <td className="py-1">{b.label}</td>
                  <td className="py-1 text-right">
                    {b.withOp}/{b.rounds} {b.rounds ? `(${pct(b.withOp / b.rounds)})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <FindingList findings={view.findings.operator} />
      </div>
    </div>
  );
}

function Report({ title, view }: { title: string; view: SideView }) {
  const loud = view.habits.filter((h) => (h.percentile ?? 0) >= 0.75);
  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">Scouting report: {title}</h2>
          <p className="text-sm text-slate-400">
            Sample: {view.rounds} rounds, {view.games} maps, {view.matches} matches. Every line comes from counted rounds.
          </p>
        </div>
        <button className="chip print:hidden" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print
        </button>
      </div>
      <Section title="Placeable utility" findings={view.findings.utility} />
      <Section title="Recon" findings={view.findings.recon} />
      <Section title="Operator" findings={view.findings.operator} />
      <Section title="How to beat them" findings={view.findings.counters} empty="No gap in their results passed the luck check." />
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Predictable habits</h3>
        {loud.length ? (
          <ul className="space-y-2">
            {loud.map((h) => (
              <HabitRow key={h.id + h.side} h={h} />
            ))}
          </ul>
        ) : (
          <div className="text-sm text-slate-400">Nothing more predictable than 3 in 4 teams.</div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-2xl font-black text-white">{value}</div>
      <div className="text-xs text-slate-400">{sub}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-400">
      {label}
      {children}
    </label>
  );
}

function TabButton({ on, onClick, icon, text }: { on: boolean; onClick: () => void; icon: ReactNode; text: string }) {
  return (
    <button className={`chip ${on ? 'chip-on' : ''}`} onClick={onClick}>
      {icon} {text}
    </button>
  );
}

function Center({ children }: { children: ReactNode }) {
  return <div className="flex min-h-[30vh] items-center justify-center px-6 text-center text-slate-400">{children}</div>;
}
