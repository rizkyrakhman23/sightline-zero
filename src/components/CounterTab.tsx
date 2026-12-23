import type { ScoutRound, Side } from '../data/types';
import { openings, operatorEarlyDeath, plantSites, share } from '../engine/antistrat';
import type { HabitView } from '../engine/matchprep';
import { siteLabel, type PlaceContext } from '../engine/report';
import { pct, type Finding, type OperatorProfile } from '../engine/scout';
import { FindingList, HabitRow } from './Findings';

const frac = (hits: number, n: number) => (n ? `${hits}/${n} (${pct(hits / n)})` : '–');

export function CounterTab(props: {
  team: string;
  teamId: string;
  side: Side | undefined;
  rounds: ScoutRound[];
  op: OperatorProfile;
  ctx: PlaceContext;
  findings: Finding[];
  playerName: (id: string) => string;
}) {
  const { team, side, rounds, ctx } = props;
  const plants = plantSites(rounds, ctx.sites);
  const o = openings(rounds, props.teamId);
  const t = operatorEarlyDeath(props.op, rounds, props.teamId, 20);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h2 className="text-lg font-bold">How {team} have lost</h2>
          <p className="mb-3 text-xs text-slate-400">
            Each line compares two groups of {team}'s own rounds. It is only written when both groups are big enough, and the tag says how likely the gap is to be luck:
            strong = luck less than 1 time in 20 with 10+ rounds a side, moderate = less than 1 in 5. Setups are compared in full buys only, so money does not explain the gap.
          </p>
          <FindingList
            findings={props.findings}
            empty={`No gap passed the check with these filters. That is a finding too: on this sample ${team} show no clear weak spot in retakes, opening duels, Operator trades or setups.`}
          />
        </div>
      </div>
      <div className="space-y-3 text-sm">
        {side && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
            <div className="mb-1 font-semibold">After the plant</div>
            <div className="mb-2 text-xs text-slate-400">
              {side === 'defender' ? `Won by ${team} = retake succeeded.` : `Won by ${team} = post-plant held.`} {plants.planted} of {rounds.length} rounds had a plant.
            </div>
            <table className="w-full text-xs text-slate-300">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1 text-left font-normal">Site</th>
                  <th className="py-1 text-right font-normal">Plants</th>
                  <th className="py-1 text-right font-normal">{team} won</th>
                  <th className="py-1 text-right font-normal">Usual plant</th>
                </tr>
              </thead>
              <tbody>
                {plants.bySite.map((s) => (
                  <tr key={s.site} className="border-t border-slate-800/70">
                    <td className="py-1">{siteLabel(s.site, ctx)}</td>
                    <td className="py-1 text-right">{s.rounds}</td>
                    <td className="py-1 text-right">{frac(s.won, s.rounds)}</td>
                    <td className="py-1 text-right">{Math.round(s.medianPlant)} s</td>
                  </tr>
                ))}
                <tr className="border-t border-slate-800/70 text-slate-400">
                  <td className="py-1">No plant</td>
                  <td className="py-1 text-right">{plants.noPlant.n}</td>
                  <td className="py-1 text-right">{frac(plants.noPlant.hits, plants.noPlant.n)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="mb-1 font-semibold">Opening duels</div>
          <div className="mb-2 text-xs text-slate-400">
            {team} won {frac(o.wonOpening.hits, o.wonOpening.n)} after getting the first kill and {frac(o.lostOpening.hits, o.lostOpening.n)} after losing it.
          </div>
          <table className="w-full text-xs text-slate-300">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1 text-left font-normal">Player</th>
                <th className="py-1 text-right font-normal">First kill (round won)</th>
                <th className="py-1 text-right font-normal">First death (round won)</th>
              </tr>
            </thead>
            <tbody>
              {mergeOpeners(o).map((p) => (
                <tr key={p.player} className="border-t border-slate-800/70">
                  <td className="py-1">{props.playerName(p.player)}</td>
                  <td className="py-1 text-right">{p.kills ? `${p.kills} (${pct(p.killWon / p.kills)})` : '–'}</td>
                  <td className="py-1 text-right">{p.deaths ? `${p.deaths} (${pct(p.deathWon / p.deaths)})` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {t.died.n + t.survived.n > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-300">
            <div className="mb-1 text-sm font-semibold text-slate-100">Operator rounds</div>
            Operator holder died in the first 20 s: {team} won {frac(t.died.hits, t.died.n)}. Survived the first 20 s: {frac(t.survived.hits, t.survived.n)}.
            {t.died.n && t.survived.n ? ` Gap ${Math.round((share(t.survived) - share(t.died)) * 100)} points.` : ''}
          </div>
        )}
      </div>
    </div>
  );
}

function mergeOpeners(o: ReturnType<typeof openings>) {
  const m = new Map<string, { player: string; kills: number; killWon: number; deaths: number; deathWon: number }>();
  const get = (p: string) => m.get(p) ?? m.set(p, { player: p, kills: 0, killWon: 0, deaths: 0, deathWon: 0 }).get(p)!;
  for (const k of o.firstKills) Object.assign(get(k.player), { kills: k.kills, killWon: k.won });
  for (const d of o.firstDeaths) Object.assign(get(d.player), { deaths: d.deaths, deathWon: d.won });
  return [...m.values()].sort((a, b) => b.kills + b.deaths - (a.kills + a.deaths));
}

export function HabitsTab({ team, list, hasBaselines }: { team: string; list: HabitView[]; hasBaselines: boolean }) {
  const sorted = list.slice().sort((a, b) => (b.percentile ?? -1) - (a.percentile ?? -1));
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
      <h2 className="text-lg font-bold">How readable is {team}?</h2>
      <p className="mb-3 text-xs text-slate-400">
        The habits an opposing analyst would find first, measured the same way for every team with 24+ rounds on this map and side. Red = more predictable than 3 in 4 teams.
        Use it on Cloud9 to see what opponents can read, or on an opponent to see what they repeat.
      </p>
      {!hasBaselines && (
        <div className="mb-3 rounded-md bg-amber-500/15 px-2 py-1 text-xs text-amber-300">
          League comparison missing: run <code>npm run baselines</code> once to build it.
        </div>
      )}
      {sorted.length === 0 ? (
        <div className="text-sm text-slate-400">Not enough rounds to measure habits with these filters.</div>
      ) : (
        <ul className="space-y-2">
          {sorted.map((h) => (
            <HabitRow key={h.id + h.side} h={h} />
          ))}
        </ul>
      )}
    </div>
  );
}
