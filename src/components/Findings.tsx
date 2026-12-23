import type { Finding } from '../engine/scout';
import type { HabitView } from '../engine/matchprep';

export function FindingList({ findings, empty }: { findings: Finding[]; empty?: string }) {
  if (!findings.length) return <div className="text-sm text-slate-400">{empty ?? 'Nothing repeats often enough with these filters.'}</div>;
  return (
    <ul className="space-y-2">
      {findings.map((f, i) => (
        <li key={i} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 print:border-slate-300 print:bg-white">
          <div className="flex items-start gap-2">
            <Strength s={f.strength} />
            <div>
              <div className="text-sm font-semibold text-slate-100 print:text-black">{f.headline}</div>
              <div className="mt-0.5 text-xs text-slate-400 print:text-slate-700">{f.evidence}</div>
              {f.counter && <div className="mt-1 text-xs text-sky-300 print:text-sky-800">Counter idea: {f.counter}</div>}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Strength({ s }: { s: Finding['strength'] }) {
  const style = s === 'strong' ? 'bg-emerald-500/20 text-emerald-300' : s === 'moderate' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-700/50 text-slate-300';
  return <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${style}`}>{s}</span>;
}

export function Section({ title, findings, empty }: { title: string; findings: Finding[]; empty?: string }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      <FindingList findings={findings} empty={empty} />
    </div>
  );
}

/** One habit: the team's value against the league median, with the percentile in words. */
export function HabitRow({ h }: { h: HabitView }) {
  const v = Math.round(h.value * 100);
  const med = h.leagueMedian === null ? null : Math.round(h.leagueMedian * 100);
  const p = h.percentile === null ? null : Math.round(h.percentile * 100);
  const loud = (h.percentile ?? 0) >= 0.75;
  return (
    <li className={`rounded-lg border p-3 ${loud ? 'border-rose-500/40 bg-rose-500/5' : 'border-slate-800 bg-slate-950/50'} print:border-slate-300 print:bg-white`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-slate-100 print:text-black">
          {h.label} <span className="font-normal text-slate-400">· {h.side === 'defender' ? 'defence' : 'attack'}</span>
        </span>
        <span className="text-lg font-black text-white print:text-black">{v}%</span>
      </div>
      <div className="relative mt-1.5 h-2 rounded bg-slate-800">
        <div className={`h-2 rounded ${loud ? 'bg-rose-500' : 'bg-sky-500'}`} style={{ width: `${v}%` }} />
        {med !== null && <div className="absolute -top-1 h-4 w-0.5 bg-white" style={{ left: `${med}%` }} title={`League median ${med}%`} />}
      </div>
      <div className="mt-1 text-xs text-slate-400 print:text-slate-700">
        {h.detail}.{' '}
        {p !== null && med !== null
          ? `League median ${med}% (white line). More predictable than ${p}% of ${h.leagueTeams} teams on this map and side.`
          : 'Not enough teams on this map and side to compare with the league.'}
      </div>
    </li>
  );
}
