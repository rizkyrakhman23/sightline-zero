import { useState } from 'react';
import { ClipboardCopy, Printer } from 'lucide-react';
import { matchPrepMarkdown, STANDS_OUT, type MatchPrepModel } from '../engine/matchprep';
import { titleCase } from '../engine/report';
import { FindingList, HabitRow } from './Findings';

const utc = (ms: number) => new Date(ms).toISOString().slice(11, 19) + ' UTC';

export function MatchPrepView({ model, builtMs, demo }: { model: MatchPrepModel; builtMs?: number; demo?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/40 p-5 print:border-0 print:bg-white print:p-0 print:text-black">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black">
            Match prep: {model.us} vs {model.them}
          </h2>
          <p className="text-sm text-slate-400 print:text-slate-700">
            {model.them}'s {model.maps.length} most played maps · {model.rounds} rounds from {model.matches} matches · official GRID data
            {builtMs !== undefined ? ` · built in ${(builtMs / 1000).toFixed(1)} s` : ''}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button className="chip" onClick={() => navigator.clipboard.writeText(matchPrepMarkdown(model)).then(() => setCopied(true))}>
            <ClipboardCopy className="h-4 w-4" /> {copied ? 'Copied' : 'Copy as Markdown'}
          </button>
          <button className="chip" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>

      {model.maps.map((p) => {
        const theirs = [...p.defence.habits, ...p.attack.habits].filter((h) => (h.percentile ?? 0) >= STANDS_OUT);
        return (
          <section key={p.map} className="space-y-3 border-t border-slate-800 pt-4 print:break-inside-avoid print:border-slate-300">
            <h3 className="text-xl font-bold">
              {titleCase(p.map)} <span className="text-sm font-normal text-slate-400">· {p.games} maps played · {p.defence.rounds} defence and {p.attack.rounds} attack rounds</span>
            </h3>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Their defence: setups and Operator</h4>
                <FindingList findings={[...p.defence.utility, ...p.defence.operator]} />
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">How to beat them</h4>
                <div className="text-xs font-semibold text-slate-300">When we attack ({model.them} defend)</div>
                <FindingList findings={p.defence.counters} empty="No gap in their defence results passed the luck check." />
                <div className="pt-1 text-xs font-semibold text-slate-300">When we defend ({model.them} attack)</div>
                <FindingList findings={p.attack.counters} empty="No gap in their attack results passed the luck check." />
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Their predictable habits</h4>
                {theirs.length ? (
                  <ul className="space-y-2">
                    {theirs.map((h) => (
                      <HabitRow key={h.id + h.side} h={h} />
                    ))}
                  </ul>
                ) : (
                  <div className="text-sm text-slate-400">Nothing more predictable than 3 in 4 teams.</div>
                )}
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Our habits they can read <span className="normal-case">({model.us}, {p.oursRounds} rounds)</span>
                </h4>
                {p.ours.length ? (
                  <ul className="space-y-2">
                    {p.ours.map((h) => (
                      <HabitRow key={h.id + h.side} h={h} />
                    ))}
                  </ul>
                ) : (
                  <div className="text-sm text-slate-400">
                    {p.oursRounds < 24 ? `${model.us} have too few rounds on this map to measure.` : `None of ${model.us}'s habits stand out against the league here.`}
                  </div>
                )}
              </div>
            </div>
            {p.vod.length > 0 && (
              <div>
                <h4 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-400">Rounds to watch before the match</h4>
                <ul className="grid gap-1 text-xs text-slate-300 sm:grid-cols-2 print:text-black">
                  {p.vod.map((v, i) => (
                    <li key={i} className="rounded border border-slate-800 px-2 py-1 print:border-slate-300">
                      {v.date} · vs {v.opponent} · round {v.round} ({v.side === 'defender' ? 'defence' : 'attack'}) · {v.why}
                      {v.at && !demo ? ` · ${utc(v.at)}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
