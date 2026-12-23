import type { Evidence } from '../engine/scout';
import { clockLabel } from '../engine/scout';
import { evidenceToCsv } from '../engine/evidenceCsv';

interface Props {
  title: string;
  items: Evidence[];
  fileName: string;
  teamName: (id: string) => string;
  playerName: (id: string) => string;
}

const fmtDate = (iso: string) => iso.slice(0, 10);
const fmtUtc = (ms: number) => new Date(ms).toISOString().slice(11, 19);

// Every number in the app can be opened down to the rounds behind it, with the UTC time of the
// moment, so a coach can jump to the right spot in the broadcast VOD and check it.
export function EvidenceList({ title, items, fileName, teamName, playerName }: Props) {
  const rows = items
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.round - b.round || a.t - b.t);
  const exportCsv = () => {
    const blob = new Blob([evidenceToCsv(rows, teamName, playerName)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">{rows.length} moments · newest first</span>
          <button className="chip" onClick={exportCsv}>Export CSV</button>
        </div>
      </div>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-900 text-slate-400">
            <tr>
              <th className="px-3 py-1.5 font-medium">Date</th>
              <th className="px-2 py-1.5 font-medium">vs</th>
              <th className="px-2 py-1.5 font-medium">Map · round</th>
              <th className="px-2 py-1.5 font-medium">When</th>
              <th className="px-2 py-1.5 font-medium">Player</th>
              <th className="px-2 py-1.5 font-medium" title="UTC time of the moment, to find it in the VOD">UTC</th>
              <th className="px-2 py-1.5 font-medium">Round</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e, i) => (
              <tr key={i} className="border-t border-slate-800/70 text-slate-300">
                <td className="px-3 py-1.5 whitespace-nowrap">{fmtDate(e.date)}</td>
                <td className="px-2 py-1.5">{teamName(e.opponent)}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {e.map} · R{e.round}
                </td>
                <td className="px-2 py-1.5 whitespace-nowrap">{clockLabel(e.t).replace(' on the round clock', '')}</td>
                <td className="px-2 py-1.5">{playerName(e.player)}</td>
                <td className="px-2 py-1.5 font-mono text-slate-400">{fmtUtc(e.at)}</td>
                <td className={`px-2 py-1.5 ${e.won ? 'text-emerald-400' : 'text-rose-400'}`}>{e.won ? 'won' : 'lost'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
