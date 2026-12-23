import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ClipboardCopy, Crosshair, Eye, FileText, FolderOpen, Printer, Radar, ShieldAlert, Swords, Users } from 'lucide-react';
import type { DataIndex, SeriesFile, Side } from './data/types';
import { folderSource, loadSeries, serverSource, type DataSource } from './data/load';
import { MapView, type MapDot, type MapMarker } from './components/MapView';
import { EvidenceList } from './components/Evidence';
import { abilityName, agentName, type AbilityCategory } from './engine/abilities';
import {
  agentsPlayed,
  clockLabel,
  collectRounds,
  operatorProfile,
  pct,
  PISTOL_ROUNDS,
  utilitySpots,
  type Finding,
  type UtilitySpot
} from './engine/scout';
import { antiStratFindings, describePlace, operatorFindings, titleCase, utilityFindings, type PlaceContext } from './engine/report';
import { habits, type Baselines } from './engine/predictability';
import { openings, operatorEarlyDeath, plantSites } from './engine/antistrat';
import { buildMatchPrep, habitViews, type HabitView, type MatchPrepModel } from './engine/matchprep';
import { gamesFromPatch, patchesOf } from './engine/patches';
import { FindingList, HabitRow, Section } from './components/Findings';
import { CounterTab, HabitsTab } from './components/CounterTab';
import { MatchPrepView } from './components/MatchPrep';

type Tab = 'prep' | 'utility' | 'operator' | 'counter' | 'habits' | 'report';
type SideChoice = Side | 'both';
type Lens = 'placeable' | 'recon' | 'cast-from';

const LENS: Record<Lens, { label: string; cats: AbilityCategory[]; color: string; note: string }> = {
  placeable: {
    label: 'Placeable setups',
    cats: ['placeable'],
    color: '#a78bfa',
    note: 'Trapwires, alarm bots, turrets, Vyse and Deadlock walls, Chamber trips. Set down by the caster, so the cast spot is where the utility sits.'
  },
  recon: {
    label: 'Recon',
    cats: ['recon'],
    color: '#34d399',
    note: 'Recon bolts, drones, Fade and Skye info. The spot is where the info was gathered from.'
  },
  'cast-from': {
    label: 'Smokes, flashes, stalls (cast from)',
    cats: ['smoke', 'flash', 'stall'],
    color: '#fbbf24',
    note: 'GRID does not record where these land. The spots show where they were cast from, never where they landed.'
  }
};

function leagueOf(events: string[]): string {
  const e = events[events.length - 1] ?? '';
  if (e.startsWith('Game Changers')) return 'GC ' + e.split(' ')[2];
  if (e.startsWith('VCT Americas')) return 'VCT Americas';
  if (e.startsWith('VALORANT Masters')) return 'Masters';
  return e.split(' - ')[0];
}

const WINDOW_COLORS = ['#f43f5e', '#f59e0b', '#60a5fa'];
const FULL_BUY = 20000;

export function App() {
  const [source, setSource] = useState<DataSource>(() => serverSource());
  const [index, setIndex] = useState<DataIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [baselines, setBaselines] = useState<Baselines | null>(null);
  const [teamId, setTeamId] = useState<string>('');
  const [files, setFiles] = useState<SeriesFile[]>([]);
  const [loaded, setLoaded] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [map, setMap] = useState<string>('');
  const [side, setSide] = useState<SideChoice>('defender');
  const [fullBuy, setFullBuy] = useState(false);
  const [pistolRounds, setPistolRounds] = useState(false);
  const [recent, setRecent] = useState<'all' | '2026'>('all');
  const [patch, setPatch] = useState('');
  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>('prep');
  const [lens, setLens] = useState<Lens>('placeable');
  const [selected, setSelected] = useState<string | null>(null);
  const [siteNames, setSiteNames] = useState<Record<string, Record<string, string>>>(() => {
    try {
      return JSON.parse(localStorage.getItem('sightline.siteNames') ?? '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    setError(null);
    setIndex(null);
    source
      .index()
      .then((idx) => {
        setIndex(idx);
        const c9 = idx.teams.find((t) => t.name === 'Cloud9');
        const last = c9 && [...idx.series].reverse().find((s) => c9.id in s.teams);
        const opp = last && Object.keys(last.teams).find((t) => t !== c9!.id);
        setTeamId(opp ?? idx.teams[0]?.id ?? '');
      })
      .catch((e) => setError(String(e.message ?? e)));
    source.baselines().then(setBaselines).catch(() => setBaselines(null));
  }, [source]);

  const teamName = (id: string) => index?.teams.find((t) => t.id === id)?.name ?? id;
  const playerName = (id: string) => index?.players[id]?.name ?? id;

  const teamPatches = useMemo(() => (index ? patchesOf(index, teamId) : []), [index, teamId]);
  const patchGameIds = useMemo(() => (index && patch ? gamesFromPatch(index, patch) : undefined), [index, patch]);

  const teamSeries = useMemo(
    () =>
      (index?.series ?? []).filter(
        (s) => teamId in s.teams && (recent === 'all' || s.date >= '2026-01-01')
      ),
    [index, teamId, recent]
  );

  useEffect(() => {
    if (!teamSeries.length) {
      setFiles([]);
      return;
    }
    let live = true;
    setLoaded({ done: 0, total: teamSeries.length });
    loadSeries(source, teamSeries.map((s) => s.id), (done) => live && setLoaded({ done, total: teamSeries.length }))
      .then((f) => live && setFiles(f))
      .catch((e) => live && setError(String(e.message ?? e)));
    return () => {
      live = false;
    };
  }, [source, teamSeries]);

  const maps = useMemo(() => {
    const count: Record<string, number> = {};
    for (const s of teamSeries) {
      for (const g of s.games) {
        if (patchGameIds && !patchGameIds.has(g.id)) continue;
        count[g.map] = (count[g.map] ?? 0) + 1;
      }
    }
    return Object.entries(count).sort((a, b) => b[1] - a[1]);
  }, [teamSeries, patchGameIds]);

  useEffect(() => {
    if (maps.length && !maps.some(([m]) => m === map)) setMap(maps[0][0]);
  }, [maps, map]);

  useEffect(() => setPatch(''), [teamId]);
  useEffect(() => setSelectedAgents([]), [teamId, map]);
  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, patch, selectedAgents, tab]);

  const roundFilter = {
    map,
    side: side === 'both' ? undefined : side,
    games: patchGameIds,
    minLoadout: fullBuy ? FULL_BUY : undefined,
    rounds: pistolRounds ? PISTOL_ROUNDS : undefined
  };
  const agentSample = useMemo(
    () =>
      collectRounds(files, teamId, roundFilter),
    [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds]
  );
  const agentChoices = useMemo(() => agentsPlayed(agentSample, teamId), [agentSample, teamId]);
  const rounds = useMemo(
    () => collectRounds(files, teamId, { ...roundFilter, agents: selectedAgents }),
    [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds, selectedAgents]
  );
  const spots = useMemo(() => utilitySpots(rounds, teamId, { categories: LENS[lens].cats }), [rounds, teamId, lens]);
  const op = useMemo(() => operatorProfile(rounds, teamId), [rounds, teamId]);
  const placeable = useMemo(() => (lens === 'placeable' ? spots : utilitySpots(rounds, teamId, { categories: ['placeable'] })), [lens, spots, rounds, teamId]);

  const info = index?.maps[map];
  const names = siteNames[map] ?? {};
  const ctx: PlaceContext = { sites: info?.sites ?? [], spawn: info?.spawn ?? {}, siteNames: names };
  const sideArg = side === 'both' ? undefined : side;
  const tName = teamName(teamId);
  const evidenceFileName = `sightline-${tName}-${titleCase(map)}`.toLowerCase().replace(/\s+/g, '-') + '.csv';
  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}${selectedAgents.length ? `, with ${selectedAgents.map(agentName).join(' + ')}` : ''}`;
  const counters = antiStratFindings(tName, sideArg, rounds, teamId, op, placeable, ctx, playerName);
  const habitList: HabitView[] = (sideArg ? [sideArg] : (['defender', 'attacker'] as Side[])).flatMap((s) => {
    const r = sideArg ? rounds : rounds.filter((x) => x.side === s);
    const o = sideArg ? op : operatorProfile(r, teamId);
    const pl = sideArg ? placeable : utilitySpots(r, teamId, { categories: ['placeable'] });
    return habitViews(habits(r, teamId, s, ctx, o, pl, playerName), s, map, baselines);
  });
  const games = new Set(rounds.map((r) => r.gameId)).size;
  const matches = new Set(rounds.map((r) => r.seriesId)).size;

  const setSiteName = (id: string, value: string) => {
    const next = { ...siteNames, [map]: { ...names, [id]: value.toUpperCase().slice(0, 2) } };
    setSiteNames(next);
    localStorage.setItem('sightline.siteNames', JSON.stringify(next));
  };

  if (error && !index) return <NoData error={error} onFolder={(f) => setSource(folderSource(f))} />;
  if (!index) return <Splash text="Reading the local GRID index…" />;

  const teamsForPicker = index.teams.filter((t) => t.series >= 2);
  const c9 = index.teams.filter((t) => t.name === 'Cloud9' || t.name === 'Cloud9 GC');

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 bg-[#070b16]/90 px-5 py-3 print:hidden">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <Radar className="h-5 w-5 text-sky-400" />
            <span className="text-lg font-black tracking-tight">SIGHTLINE ZERO</span>
            <span className="hidden text-xs text-slate-400 md:inline">Opponent utility & Operator scouting from official GRID data</span>
          </div>
          <div className="ml-auto text-xs text-slate-500">
            {index.series.length} matches indexed · data read from your {source.label}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-4 px-5 py-4">
        <section className="flex flex-wrap items-end gap-3 print:hidden">
          <Field label="Scout team">
            <select className="sel min-w-56" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
              {teamsForPicker.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {leagueOf(t.events)} ({t.series})
                </option>
              ))}
            </select>
          </Field>
          <div className="flex gap-1">
            {c9.map((t) => (
              <button key={t.id} className={`chip ${teamId === t.id ? 'chip-on' : ''}`} onClick={() => setTeamId(t.id)} title="Run the same analysis on Cloud9's own matches">
                <Users className="h-3.5 w-3.5" /> Self-scout {t.name}
              </button>
            ))}
          </div>
          <Field label="Map">
            <select className="sel" value={map} onChange={(e) => setMap(e.target.value)}>
              {maps.map(([m, n]) => (
                <option key={m} value={m}>
                  {titleCase(m)} ({n} maps)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Side">
            <div className="flex gap-1">
              {(['defender', 'attacker', 'both'] as SideChoice[]).map((s) => (
                <button key={s} className={`chip ${side === s ? 'chip-on' : ''}`} onClick={() => setSide(s)}>
                  {s === 'defender' ? 'Defence' : s === 'attacker' ? 'Attack' : 'Both'}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Period">
            <div className="flex gap-1">
              <button className={`chip ${recent === 'all' ? 'chip-on' : ''}`} onClick={() => setRecent('all')}>2025-2026</button>
              <button className={`chip ${recent === '2026' ? 'chip-on' : ''}`} onClick={() => setRecent('2026')}>2026 only</button>
            </div>
          </Field>
          <Field label="Patch">
            <select className="sel" value={patch} onChange={(e) => setPatch(e.target.value)}>
              <option value="">All patches</option>
              {teamPatches.map((entry) => (
                <option key={entry.patch} value={entry.patch}>{entry.patch} ({entry.games} maps)</option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 pb-1.5 text-sm text-slate-300">
            <input type="checkbox" checked={fullBuy} onChange={(e) => {
              const enabled = e.target.checked;
              setFullBuy(enabled);
              if (enabled) setPistolRounds(false);
            }} />
            Full buys only
          </label>
          <label className="flex items-center gap-2 pb-1.5 text-sm text-slate-300">
            <input type="checkbox" checked={pistolRounds} onChange={(e) => {
              const enabled = e.target.checked;
              setPistolRounds(enabled);
              if (enabled) setFullBuy(false);
            }} />
            Pistol rounds only
          </label>
        </section>

        <section className="flex flex-wrap items-center gap-2 text-sm print:hidden">
          <span className="mr-1 text-slate-400">Agents</span>
          {agentChoices.length ? agentChoices.slice(0, 10).map(({ agent, rounds: count }) => (
            <button
              key={agent}
              className={`chip ${selectedAgents.includes(agent) ? 'chip-on' : ''}`}
              aria-pressed={selectedAgents.includes(agent)}
              onClick={() => setSelectedAgents((current) => current.includes(agent)
                ? current.filter((selectedAgent) => selectedAgent !== agent)
                : [...current, agent])}
            >
              {agentName(agent)} {count}
            </button>
          )) : <span className="text-slate-500">No agents in this sample.</span>}
          {selectedAgents.length > 0 && (
            <button className="chip" onClick={() => setSelectedAgents([])}>Clear</button>
          )}
        </section>

        <section className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-md bg-slate-800 px-2 py-1 text-slate-200">
            Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches{filterLabel}
          </span>
          {loaded.done < loaded.total && (
            <span className="text-slate-400">
              loading matches {loaded.done}/{loaded.total}…
            </span>
          )}
          {rounds.length > 0 && rounds.length < 24 && (
            <span className="rounded-md bg-amber-500/15 px-2 py-1 text-amber-300">Small sample: treat every number as a hint, not a rule.</span>
          )}
          <nav className="ml-auto flex gap-1 print:hidden">
            <TabButton on={tab === 'prep'} onClick={() => setTab('prep')} icon={<FileText className="h-4 w-4" />} text="Match prep" />
            <TabButton on={tab === 'utility'} onClick={() => setTab('utility')} icon={<ShieldAlert className="h-4 w-4" />} text="Utility setups" />
            <TabButton on={tab === 'operator'} onClick={() => setTab('operator')} icon={<Crosshair className="h-4 w-4" />} text="Operator" />
            <TabButton on={tab === 'counter'} onClick={() => setTab('counter')} icon={<Swords className="h-4 w-4" />} text="How to beat them" />
            <TabButton on={tab === 'habits'} onClick={() => setTab('habits')} icon={<Eye className="h-4 w-4" />} text="Predictability" />
            <TabButton on={tab === 'report'} onClick={() => setTab('report')} icon={<ClipboardCopy className="h-4 w-4" />} text="Scouting report" />
          </nav>
        </section>

        {tab === 'prep' ? (
          <MatchPrepTab index={index} source={source} themId={teamId} them={files} games={patchGameIds} loading={loaded.done < loaded.total} baselines={baselines} siteNames={siteNames} teamName={teamName} playerName={playerName} />
        ) : !info ? (
          <Splash text="No map outline for this map yet." />
        ) : tab === 'counter' ? (
          <CounterTab
            team={tName}
            side={sideArg}
            rounds={rounds.length}
            plants={plantSites(rounds, ctx.sites)}
            openings={openings(rounds, teamId)}
            opTrade={operatorEarlyDeath(op, rounds, teamId, 20)}
            ctx={ctx}
            findings={counters}
            playerName={playerName}
          />
        ) : tab === 'habits' ? (
          <HabitsTab team={tName} list={habitList} hasBaselines={!!baselines} />
        ) : tab === 'utility' ? (
          <UtilityTab
            info={info}
            spots={spots}
            lens={lens}
            setLens={setLens}
            selected={selected}
            setSelected={setSelected}
            ctx={ctx}
            names={names}
            setSiteName={setSiteName}
            teamName={teamName}
            playerName={playerName}
            evidenceFileName={evidenceFileName}
          />
        ) : tab === 'operator' ? (
          <OperatorTab info={info} op={op} ctx={ctx} names={names} teamName={teamName} playerName={playerName} evidenceFileName={evidenceFileName} findings={operatorFindings(tName, map, sideArg, op, ctx, playerName)} />
        ) : (
          <ReportTab
            title={`${tName} on ${titleCase(map)}${sideArg ? ` (${sideArg === 'defender' ? 'defence' : 'attack'})` : ''}`}
            sample={`${rounds.length} rounds, ${games} maps, ${matches} matches${filterLabel}`}
            utility={utilityFindings(tName, map, sideArg, utilitySpots(rounds, teamId, { categories: ['placeable'] }), ctx, playerName)}
            recon={utilityFindings(tName, map, sideArg, utilitySpots(rounds, teamId, { categories: ['recon'] }), ctx, playerName, 3)}
            operator={operatorFindings(tName, map, sideArg, op, ctx, playerName)}
            counters={counters}
            habits={habitList.filter((h) => (h.percentile ?? 0) >= 0.75)}
          />
        )}

        <footer className="pt-2 text-xs leading-relaxed text-slate-500">
          Data: official GRID esports data from the Cloud9 x JetBrains hackathon repository, read from your own local copy. Nothing is uploaded.
          Positions are the caster's position at the moment of the cast, from the ability supplement (5 samples a second; 1 a second in VCT Americas 2025). GRID does not record where
          abilities land. Sites are found by clustering bomb plant positions; name them on the map.
        </footer>
      </main>
    </div>
  );
}

function UtilityTab(props: {
  info: NonNullable<DataIndex['maps'][string]>;
  spots: UtilitySpot[];
  lens: Lens;
  setLens: (l: Lens) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
  ctx: PlaceContext;
  names: Record<string, string>;
  setSiteName: (id: string, v: string) => void;
  teamName: (id: string) => string;
  playerName: (id: string) => string;
  evidenceFileName: string;
}) {
  const { info, spots, lens, selected, ctx } = props;
  const top = spots.slice(0, 10);
  const markers: MapMarker[] = top.map((s, i) => ({
    id: String(i),
    x: s.cluster.x,
    y: s.cluster.y,
    r: s.cluster.radius,
    weight: Math.min(1, s.share),
    label: `${abilityName(s.ability)} ${pct(s.share)}`,
    color: LENS[lens].color
  }));
  const sel = selected !== null ? top[Number(selected)] : null;
  const dots: MapDot[] = sel ? sel.cluster.items.map((e) => ({ pos: e.pos, color: '#ffffff' })) : [];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(LENS) as Lens[]).map((l) => (
            <button key={l} className={`chip ${lens === l ? 'chip-on' : ''}`} onClick={() => props.setLens(l)}>
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: LENS[l].color }} /> {LENS[l].label}
            </button>
          ))}
        </div>
        <MapView info={info} markers={markers} dots={dots} selected={selected} onSelect={props.setSelected} siteNames={props.names} />
        <SiteNamer info={info} names={props.names} onChange={props.setSiteName} />
        <p className="text-xs text-slate-400">{LENS[lens].note}</p>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50">
          <div className="border-b border-slate-800 px-3 py-2 text-sm font-semibold">Most repeated spots</div>
          {top.length === 0 && <div className="px-3 py-6 text-sm text-slate-400">No spot repeats in 3 or more rounds with these filters.</div>}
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
                    {s.cluster.rounds} of {s.agentRounds} rounds with {agentName(s.agent)} · {describePlace(s.cluster.x, s.cluster.y, ctx)} ·{' '}
                    {s.medianT < 0 ? 'buy phase' : clockLabel(s.medianT).replace(' on the round clock', ' left')}
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </div>
        {sel && (
          <EvidenceList
            title={`${abilityName(sel.ability)} ${describePlace(sel.cluster.x, sel.cluster.y, ctx)}: the rounds behind ${pct(sel.share)}`}
            items={sel.cluster.items}
            teamName={props.teamName}
            playerName={props.playerName}
            fileName={props.evidenceFileName}
          />
        )}
      </div>
    </div>
  );
}

function OperatorTab(props: {
  info: NonNullable<DataIndex['maps'][string]>;
  op: ReturnType<typeof operatorProfile>;
  ctx: PlaceContext;
  names: Record<string, string>;
  teamName: (id: string) => string;
  playerName: (id: string) => string;
  evidenceFileName: string;
  findings: Finding[];
}) {
  const { op, info } = props;
  const [win, setWin] = useState<number | null>(null);
  const shown = op.engagements.filter((e) => {
    if (win === null) return true;
    const w = op.windows[win];
    return e.t > w.from && e.t <= w.to;
  });
  const dots: MapDot[] = shown.map((e) => {
    const wi = op.windows.findIndex((w) => e.t > w.from && e.t <= w.to);
    return { pos: e.pos, color: WINDOW_COLORS[wi < 0 ? 2 : wi], hollow: e.kind === 'death' };
  });
  const holders = Object.entries(op.holders).sort((a, b) => b[1] - a[1]);
  const total = op.engagements.length || 1;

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
          <span className="ml-2 text-slate-400">● kill with the Operator · ○ Operator holder died</span>
        </div>
        <MapView info={info} dots={dots} siteNames={props.names} />
      </div>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Rounds with an Operator" value={pct(op.buyRate)} sub={`${op.roundsWithOp} of ${op.rounds} rounds`} />
          <Stat label="Operator fights" value={String(op.engagements.length)} sub={`${op.engagements.filter((e) => e.kind === 'kill').length} kills · ${op.engagements.filter((e) => e.kind === 'death').length} deaths`} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-sm">
          <div className="mb-2 font-semibold">Who holds it</div>
          {holders.length === 0 && <div className="text-slate-400">Nobody held an Operator at the end of the buy phase.</div>}
          {holders.map(([p, n]) => (
            <div key={p} className="mb-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>{props.playerName(p)}</span>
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
        <FindingList findings={props.findings} />
        {shown.length > 0 && <EvidenceList title="Operator fights" items={shown} fileName={props.evidenceFileName} teamName={props.teamName} playerName={props.playerName} />}
      </div>
    </div>
  );
}

function ReportTab(props: { title: string; sample: string; utility: Finding[]; recon: Finding[]; operator: Finding[]; counters: Finding[]; habits: HabitView[] }) {
  const [copied, setCopied] = useState(false);
  const markdown = [
    `# Scouting report: ${props.title}`,
    `Sample: ${props.sample}. Source: official GRID data.`,
    '',
    '## Placeable utility',
    ...props.utility.map(md),
    '## Recon',
    ...props.recon.map(md),
    '## Operator',
    ...props.operator.map(md),
    '## How to beat them',
    ...props.counters.map(md),
    '## Predictable habits',
    ...props.habits.map((h) => `- ${h.label}: ${Math.round(h.value * 100)}%, ${h.detail}. More predictable than ${Math.round((h.percentile ?? 0) * 100)}% of ${h.leagueTeams} teams.`)
  ].join('\n');
  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">Scouting report: {props.title}</h2>
          <p className="text-sm text-slate-400">Sample: {props.sample}. Every line below comes from counted rounds; open the Utility and Operator tabs for the rounds behind it.</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button className="chip" onClick={() => navigator.clipboard.writeText(markdown).then(() => setCopied(true))}>
            <ClipboardCopy className="h-4 w-4" /> {copied ? 'Copied' : 'Copy as Markdown'}
          </button>
          <button className="chip" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>
      <Section title="Placeable utility" findings={props.utility} />
      <Section title="Recon" findings={props.recon} />
      <Section title="Operator" findings={props.operator} />
      <Section title="How to beat them" findings={props.counters} empty="No gap in their results passed the luck check with these filters." />
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Predictable habits</h3>
        {props.habits.length ? (
          <ul className="space-y-2">
            {props.habits.map((h) => (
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

const md = (f: Finding) => `- **${f.headline}** ${f.evidence}${f.counter ? `\n  - Counter: ${f.counter}` : ''}\n`;

function SiteNamer({ info, names, onChange }: { info: NonNullable<DataIndex['maps'][string]>; names: Record<string, string>; onChange: (id: string, v: string) => void }) {
  if (!info.sites.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
      Sites found from {info.sites.reduce((s, x) => s + x.plants, 0)} plants. Name them:
      {info.sites.map((s) => (
        <label key={s.id} className="flex items-center gap-1">
          {s.id}
          <input className="w-10 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center text-slate-100" value={names[s.id] ?? ''} placeholder="A" onChange={(e) => onChange(s.id, e.target.value)} />
        </label>
      ))}
    </div>
  );
}

function MatchPrepTab(props: {
  index: DataIndex;
  source: DataSource;
  themId: string;
  them: SeriesFile[];
  games: Set<string> | undefined;
  loading: boolean;
  baselines: Baselines | null;
  siteNames: Record<string, Record<string, string>>;
  teamName: (id: string) => string;
  playerName: (id: string) => string;
}) {
  const { index, themId } = props;
  const c9 = index.teams.filter((t) => t.name === 'Cloud9' || t.name === 'Cloud9 GC');
  const themTeam = index.teams.find((t) => t.id === themId);
  const gc = (themTeam?.events ?? []).some((e) => e.startsWith('Game Changers'));
  const defaultUs = c9.find((t) => (gc ? t.name === 'Cloud9 GC' : t.name === 'Cloud9'))?.id ?? c9[0]?.id ?? '';
  const [usId, setUsId] = useState(defaultUs);
  useEffect(() => setUsId(defaultUs), [defaultUs]);
  const [us, setUs] = useState<SeriesFile[] | null>(null);
  useEffect(() => {
    let live = true;
    setUs(null);
    const ids = index.series.filter((s) => usId in s.teams).map((s) => s.id);
    loadSeries(props.source, ids).then((f) => live && setUs(f));
    return () => {
      live = false;
    };
  }, [usId, index, props.source]);

  const built = useMemo((): { model: MatchPrepModel; ms: number } | null => {
    if (!us || props.loading || !props.them.length) return null;
    const t0 = performance.now();
    const model = buildMatchPrep({ index, themId, usId, them: props.them, us, games: props.games, baselines: props.baselines, siteNames: props.siteNames, teamName: props.teamName, playerName: props.playerName });
    return { model, ms: performance.now() - t0 };
  }, [us, props.loading, props.them, props.games, index, themId, usId, props.baselines, props.siteNames]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300 print:hidden">
        Prepare
        {c9.map((t) => (
          <button key={t.id} className={`chip ${usId === t.id ? 'chip-on' : ''}`} onClick={() => setUsId(t.id)}>
            {t.name}
          </button>
        ))}
        for {props.teamName(themId)}. Pick another opponent in "Scout team" above.
      </div>
      {themId === usId ? (
        <Splash text="Pick an opponent in Scout team: this page prepares Cloud9 for a match against them." />
      ) : built ? (
        <MatchPrepView model={built.model} builtMs={built.ms} />
      ) : (
        <Splash text="Reading both teams' matches…" />
      )}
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

function Splash({ text }: { text: string }) {
  return <div className="flex min-h-[40vh] items-center justify-center text-slate-400">{text}</div>;
}

function NoData({ error, onFolder }: { error: string; onFolder: (f: FileList) => void }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-6 py-16">
      <div className="flex items-center gap-2">
        <Radar className="h-6 w-6 text-sky-400" />
        <h1 className="text-2xl font-black">SIGHTLINE ZERO</h1>
      </div>
      <p className="text-slate-300">
        This app reads the official GRID match data from your own machine. The data license does not allow hosting it, so this page ships without any match data.
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-300">
        <li>
          Clone <code>cloud9esports/stl-hackathon-2026-grid-starter</code> next to this project.
        </li>
        <li>
          Run <code>python pipeline/extract.py</code> and <code>python pipeline/build_index.py</code> (Python 3.14+, no packages).
        </li>
        <li>
          Run <code>npm run dev</code>, or pick the generated <code>derived</code> folder below.
        </li>
      </ol>
      <label className="chip chip-on inline-flex cursor-pointer">
        <FolderOpen className="h-4 w-4" /> Open the derived folder
        <input
          type="file"
          className="hidden"
          webkitdirectory=""
          multiple
          onChange={(e) => e.target.files && onFolder(e.target.files)}
        />
      </label>
      <p className="text-xs text-slate-500">Details: {error}</p>
    </div>
  );
}
