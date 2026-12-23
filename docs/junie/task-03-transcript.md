# Session transcript (task 03)

Exported from Junie session session-261223-123004-69u8 (WebStorm 2026.3.2). Tasks 01 and 02 are in their own transcript files.

## User

Do the task in docs/junie/task-03-agent-filter.md

### Setup MCP figma-desktop-mcp failed

```text
MCP server 'figma-desktop-mcp' unavailable: state: FAILED; error: Expected status code 200 but was 502
```

## Thinking

I’ll read the agent-filter requirements and trace how the scouting view builds its sample. I’ll use hand-made rounds to check that the new filter works alongside the existing ones.

## Thinking

I’m opening the agent-filter task brief and tracing how evidence is collected so I can understand where agent filtering belongs in the existing flow.

### Read docs\junie\task-03-agent-filter.md

### Searched utilitySpots\(|operatorProfile\(|collectRounds\(|interface Evidence|type Evidence|agent(s)?\??:

```text
src\App.tsx [151—155]
src\App.tsx [160—166]
src\App.tsx [174—179]
src\App.tsx [337—342]
src\data\types.ts [12—16]
src\data\types.ts [92—96]
src\engine\demo.ts [21—25]
src\engine\demo.ts [70—74]
src\engine\demo.ts [115—121]
src\engine\matchprep.ts [3—7]
src\engine\matchprep.ts [102—109]
src\engine\matchprep.ts [126—134]
src\engine\scout.ts [20—24]
src\engine\scout.ts [58—62]
src\engine\scout.ts [147—151]
src\engine\scout.ts [177—185]
src\engine\scout.ts [194—198]
src\engine\scout.ts [281—285]
```

### Ran git 'status' '--short'

```text
?? .idea/workspace.xml
```

```text
Git status shows one untracked workspace configuration file.
```

### Read src\engine\scout.ts [1-256]

### Read .junie\guidelines.md

### Read src\App.tsx [56-298]

### Read test\scout.test.ts

### Searched ^(import|function Field)|MatchPrepTab|ignores|all maps|all sides|not affected|filter(s|ed)?\b|agentName\(

```text
src\App.tsx [1—3]
src\App.tsx [1—4]
src\App.tsx [1—5]
src\App.tsx [2—6]
src\App.tsx [3—7]
src\App.tsx [4—8]
src\App.tsx [5—9]
src\App.tsx [6—10]
src\App.tsx [16—20]
src\App.tsx [17—21]
src\App.tsx [18—22]
src\App.tsx [19—23]
src\App.tsx [20—24]
src\App.tsx [21—25]
src\App.tsx [22—26]
src\App.tsx [23—27]
src\App.tsx [110—114]
src\App.tsx [173—177]
src\App.tsx [190—194]
src\App.tsx [191—195]
src\App.tsx [299—303]
src\App.tsx [341—345]
src\App.tsx [400—404]
src\App.tsx [410—414]
src\App.tsx [418—422]
src\App.tsx [452—456]
src\App.tsx [481—485]
src\App.tsx [556—560]
src\App.tsx [590—594]
src\App.tsx [603—607]
src\App.tsx [613—617]
src\App.tsx [659—663]
```

### Searched agentName

```text
src\engine\abilities.ts [83—87]
```

## Junie

The JetBrains Air IDE MCP was successfully enabled, making 16 tools available.

### Read src\App.tsx [608-717]

### Read src\engine\matchprep.ts

## Junie

A plan was created to add and test an all-selected-agents scouting filter.

## Thinking

The existing patch and pistol filters are already in place. I’m checking the exact `Round`, `DataIndex`, and `App.tsx` state shapes so the agent picker composes with them without touching match prep or licensed data.

### Read test\scout.test.ts

### Read src\engine\scout.ts [1-315]

### Read src\data\types.ts

### Read src\App.tsx [1-250]

### Searched agentName|agentsPlayed|agentRounds

```text
src\App.tsx [5—9]
src\App.tsx [410—414]
src\App.tsx [418—422]
src\DemoApp.tsx [8—12]
src\DemoApp.tsx [266—270]
src\DemoApp.tsx [274—278]
src\DemoApp.tsx [287—291]
src\engine\abilities.ts [83—87]
src\engine\demo.ts [26—30]
src\engine\demo.ts [75—79]
src\engine\predictability.ts [6—10]
src\engine\predictability.ts [96—101]
src\engine\report.ts [2—6]
src\engine\report.ts [83—90]
src\engine\report.ts [239—244]
src\engine\scout.ts [150—154]
src\engine\scout.ts [182—191]
src\engine\scout.ts [202—206]
src\engine\scout.ts [213—217]
```

### Read src\engine\scout.ts [115-235]

### Read src\engine\abilities.ts

### Read src\App.tsx [236-356]

### Read docs\junie\task-03-agent-filter.md

### Edited src\engine\scout.ts +24 -3

#### src\engine\scout.ts

```diff
--- a/src\engine\scout.ts
+++ b/src\engine\scout.ts
@@ -1,7 +1,7 @@
 // Scouting engine: turns rounds of one team into tendencies with the evidence behind them.
 // Pure functions, no DOM, so they are unit tested with node --test.
 
-import type { Cast, Kill, ScoutRound, SeriesFile, Side, XY } from '../data/types.ts';
+import type { Cast, Kill, Round, ScoutRound, SeriesFile, Side, XY } from '../data/types.ts';
 import { abilityCategory, castSpotIsPlacement, type AbilityCategory } from './abilities.ts';
 
 export interface RoundFilter {

@@ -10,6 +10,7 @@
   opponents?: string[];
   games?: Set<string>;
   rounds?: number[];
+  agents?: string[];
   /** ISO date; rounds from series scheduled before it are dropped */
   since?: string;
   /** only rounds where the scouted team spent at least this much on loadout */

@@ -18,6 +19,26 @@
 
 export const PISTOL_ROUNDS = [1, 13];
 
+function teamAgents(round: Round, teamId: string): Set<string> {
+  const agents = new Set<string>();
+  for (const player of Object.values(round.players)) {
+    if (player.team === teamId && player.agent) agents.add(player.agent);
+  }
+  return agents;
+}
+
+export function agentsPlayed(rounds: ScoutRound[], teamId: string): { agent: string; rounds: number }[] {
+  const counts = new Map<string, number>();
+  for (const scoutRound of rounds) {
+    for (const agent of teamAgents(scoutRound.round, teamId)) {
+      counts.set(agent, (counts.get(agent) ?? 0) + 1);
+    }
+  }
+  return [...counts]
+    .map(([agent, rounds]) => ({ agent, rounds }))
+    .sort((a, b) => b.rounds - a.rounds || a.agent.localeCompare(b.agent));
+}
+
 /** Every round the team played in the given series, seen from its side. */
 export function collectRounds(series: SeriesFile[], teamId: string, filter: RoundFilter = {}): ScoutRound[] {
   const out: ScoutRound[] = [];

@@ -32,6 +53,7 @@
         const side = r.sides[teamId];
         if (!side) continue;
         if (filter.side && side !== filter.side) continue;
+        if (filter.agents?.length && !filter.agents.every((agent) => teamAgents(r, teamId).has(agent))) continue;
         const opponent = Object.keys(r.sides).find((t) => t !== teamId) ?? '';
         if (filter.opponents?.length && !filter.opponents.includes(opponent)) continue;
         if (filter.minLoadout && (r.loadout[teamId] ?? 0) < filter.minLoadout) continue;

@@ -184,8 +206,7 @@
   const agentRounds = new Map<string, number>();
 
   for (const r of rounds) {
-    const agents = new Set<string>();
-    for (const p of Object.values(r.round.players)) if (p.team === teamId && p.agent) agents.add(p.agent);
+    const agents = teamAgents(r.round, teamId);
     for (const a of agents) agentRounds.set(a, (agentRounds.get(a) ?? 0) + 1);
     for (const c of r.round.casts as Cast[]) {
       const [t, pid, ability, pos] = c;
```

## Thinking

Agent filtering is implemented in `scout.ts`, and the current fixture gives us a clean way to test rounds with overlapping and split lineups. I’m adding the selector in `App.tsx` while keeping its agent counts independent of the selected composition so the chips don’t disappear as the filter narrows the sample.

### Edited src\App.tsx +38 -10

#### src\App.tsx

```diff
--- a/src\App.tsx
+++ b/src\App.tsx
@@ -7,6 +7,7 @@
 import { abilityName, agentName, type AbilityCategory } from './engine/abilities';
 import {
   clockLabel,
+  agentsPlayed,
   collectRounds,
   operatorProfile,
   pct,

@@ -74,6 +75,7 @@
   const [pistolRounds, setPistolRounds] = useState(false);
   const [recent, setRecent] = useState<'all' | '2026'>('all');
   const [patch, setPatch] = useState('');
+  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
   const [tab, setTab] = useState<Tab>('prep');
   const [lens, setLens] = useState<Lens>('placeable');
   const [selected, setSelected] = useState<string | null>(null);

@@ -146,19 +148,26 @@
   }, [maps, map]);
 
   useEffect(() => setPatch(''), [teamId]);
-  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, patch, tab]);
+  useEffect(() => setSelectedAgents([]), [teamId, map]);
+  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, patch, selectedAgents, tab]);
 
-  const rounds = useMemo(
+  const roundFilter = {
+    map,
+    side: side === 'both' ? undefined : side,
+    games: patchGameIds,
+    minLoadout: fullBuy ? FULL_BUY : undefined,
+    rounds: pistolRounds ? PISTOL_ROUNDS : undefined
+  };
+  const agentSample = useMemo(
     () =>
-      collectRounds(files, teamId, {
-        map,
-        side: side === 'both' ? undefined : side,
-        games: patchGameIds,
-        minLoadout: fullBuy ? FULL_BUY : undefined,
-        rounds: pistolRounds ? PISTOL_ROUNDS : undefined
-      }),
+      collectRounds(files, teamId, roundFilter),
     [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds]
   );
+  const agentChoices = useMemo(() => agentsPlayed(agentSample, teamId), [agentSample, teamId]);
+  const rounds = useMemo(
+    () => collectRounds(files, teamId, { ...roundFilter, agents: selectedAgents }),
+    [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds, selectedAgents]
+  );
   const spots = useMemo(() => utilitySpots(rounds, teamId, { categories: LENS[lens].cats }), [rounds, teamId, lens]);
   const op = useMemo(() => operatorProfile(rounds, teamId), [rounds, teamId]);
   const placeable = useMemo(() => (lens === 'placeable' ? spots : utilitySpots(rounds, teamId, { categories: ['placeable'] })), [lens, spots, rounds, teamId]);

@@ -169,7 +178,7 @@
   const sideArg = side === 'both' ? undefined : side;
   const tName = teamName(teamId);
   const evidenceFileName = `sightline-${tName}-${titleCase(map)}`.toLowerCase().replace(/\s+/g, '-') + '.csv';
-  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}`;
+  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}${selectedAgents.length ? `, with ${selectedAgents.map(agentName).join(' + ')}` : ''}`;
   const counters = antiStratFindings(tName, sideArg, rounds, teamId, op, placeable, ctx, playerName);
   const habitList: HabitView[] = (sideArg ? [sideArg] : (['defender', 'attacker'] as Side[])).flatMap((s) => {
     const r = sideArg ? rounds : rounds.filter((x) => x.side === s);

@@ -275,6 +284,25 @@
           </label>
         </section>
 
+        <section className="flex flex-wrap items-center gap-2 text-sm print:hidden">
+          <span className="mr-1 text-slate-400">Agents</span>
+          {agentChoices.length ? agentChoices.slice(0, 10).map(({ agent, rounds: count }) => (
+            <button
+              key={agent}
+              className={`chip ${selectedAgents.includes(agent) ? 'chip-on' : ''}`}
+              aria-pressed={selectedAgents.includes(agent)}
+              onClick={() => setSelectedAgents((current) => current.includes(agent)
+                ? current.filter((selectedAgent) => selectedAgent !== agent)
+                : [...current, agent])}
+            >
+              {agentName(agent)} {count}
+            </button>
+          )) : <span className="text-slate-500">No agents in this sample.</span>}
+          {selectedAgents.length > 0 && (
+            <button className="chip" onClick={() => setSelectedAgents([])}>Clear</button>
+          )}
+        </section>
+
         <section className="flex flex-wrap items-center gap-2 text-sm">
           <span className="rounded-md bg-slate-800 px-2 py-1 text-slate-200">
             Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches{filterLabel}
```

### Edited test\scout.test.ts +21

#### test\scout.test.ts

```diff
--- a/test\scout.test.ts
+++ b/test\scout.test.ts
@@ -4,6 +4,7 @@
 import type { DataIndex, Round, SeriesFile } from '../src/data/types.ts';
 import {
   clockLabel,
+  agentsPlayed,
   clusterEvidence,
   collectRounds,
   operatorProfile,

@@ -89,6 +90,26 @@
   assert.equal(collectRounds([twoGames], T, { games: new Set() }).length, 0);
 });
 
+test('agent filters require every selected teammate agent and count each agent once per round', () => {
+  const rounds = fixture.games[0].rounds.map((r) => ({ ...r, players: { ...r.players } }));
+  rounds[1].players.a2 = { ...rounds[1].players.a2, agent: null };
+  rounds[2].players.a2 = { ...rounds[2].players.a2, agent: 'cypher' };
+  rounds[3].players.a1 = { ...rounds[3].players.a1, agent: 'viper' };
+  rounds[3].players.b1 = { ...rounds[3].players.b1, agent: 'cypher' };
+  const lineups = { ...fixture, games: [{ ...fixture.games[0], rounds }] };
+
+  assert.deepEqual(collectRounds([lineups], T, { agents: ['cypher'] }).map((r) => r.round.n), [1, 2, 3, 5]);
+  assert.deepEqual(collectRounds([lineups], T, { agents: ['cypher', 'jett'] }).map((r) => r.round.n), [1, 5]);
+  assert.equal(collectRounds([lineups], T, { agents: ['cypher', 'viper'] }).length, 0);
+  assert.equal(collectRounds([lineups], T, { agents: ['cypher', 'sova'] }).length, 0);
+  assert.equal(collectRounds([lineups], T, { agents: [] }).length, 5);
+  assert.deepEqual(agentsPlayed(collectRounds([lineups], T), T), [
+    { agent: 'cypher', rounds: 4 },
+    { agent: 'jett', rounds: 3 },
+    { agent: 'viper', rounds: 1 }
+  ]);
+});
+
 test('patch helpers count team games and sort numeric versions newest first', () => {
   assert.deepEqual(patchesOf(patchFixture, T), [
     { patch: '12.11', games: 1 },
```

## Thinking

The picker’s options remain stable as the selected lineup narrows the sample, and the fixture now verifies that an opponent’s agent cannot satisfy the filter. I’m making the roster check once per round, then I’ll run the unit suite and TypeScript build.

### Edited 3 files

#### src\engine\scout.ts

```diff
--- a/src\engine\scout.ts
+++ b/src\engine\scout.ts
@@ -53,7 +53,10 @@
         const side = r.sides[teamId];
         if (!side) continue;
         if (filter.side && side !== filter.side) continue;
-        if (filter.agents?.length && !filter.agents.every((agent) => teamAgents(r, teamId).has(agent))) continue;
+        if (filter.agents?.length) {
+          const agents = teamAgents(r, teamId);
+          if (!filter.agents.every((agent) => agents.has(agent))) continue;
+        }
         const opponent = Object.keys(r.sides).find((t) => t !== teamId) ?? '';
         if (filter.opponents?.length && !filter.opponents.includes(opponent)) continue;
         if (filter.minLoadout && (r.loadout[teamId] ?? 0) < filter.minLoadout) continue;
```

#### src\App.tsx

```diff
--- a/src\App.tsx
+++ b/src\App.tsx
@@ -6,8 +6,8 @@
 import { EvidenceList } from './components/Evidence';
 import { abilityName, agentName, type AbilityCategory } from './engine/abilities';
 import {
-  clockLabel,
   agentsPlayed,
+  clockLabel,
   collectRounds,
   operatorProfile,
   pct,
```

#### test\scout.test.ts

```diff
--- a/test\scout.test.ts
+++ b/test\scout.test.ts
@@ -3,8 +3,8 @@
 import assert from 'node:assert/strict';
 import type { DataIndex, Round, SeriesFile } from '../src/data/types.ts';
 import {
-  clockLabel,
   agentsPlayed,
+  clockLabel,
   clusterEvidence,
   collectRounds,
   operatorProfile,
```

### Ran npm run test:unit

```text

> sightline-zero@2.0.0 test:unit
> node --experimental-strip-types --no-warnings=ExperimentalWarning --test "test/**/*.test.ts"

✔ two-proportion p-value: equal rates are luck, a 10-0 split is not (9.0887ms)
✔ plant sites: plants are split by nearest site, rounds without a plant are kept apart (10.0281ms)
✔ openings: the earliest kill decides who won the opening and who died first (3.2217ms)
✔ anti-strat: a retake that keeps failing on one site becomes a finding with both counts (21.895ms)
✔ anti-strat: no finding when the two groups are too small to compare (1.2061ms)
✔ anti-strat: a first death is compared with a teammate dying first, not with every other round (7.0502ms)
✔ predictability: plant-site habit and league percentile (3.0024ms)
✔ rounds to watch: one per match before a second from the same match (1.5405ms)
✔ opLite keeps counts and 4 m heat cells, and drops every engagement row (7.0408ms)
✔ looksAggregate rejects UTC moments and evidence rows anywhere in the tree (1.446ms)
✔ publicPrep drops the UTC moment of every round to watch (1.1362ms)
✔ collectRounds keeps the scouted side and opponent (5.8804ms)
✔ agent filters require every selected teammate agent and count each agent once per round (4.0944ms)
✔ patch helpers count team games and sort numeric versions newest first (1.9725ms)
✔ evidence exports as escaped CSV with displayed names and times (2.723ms)
✔ a trapwire set at the same spot in 3 of 4 defence rounds is a 75% tendency (3.8411ms)
✔ clustering counts distinct rounds, not casts (1.023ms)
✔ operator profile: buy rate, holder, economy split, time window and push (3.2201ms)
✔ findings carry the sample size and say where, using the sites from the data (18.5058ms)
✔ helpers (1.6861ms)
✔ in front of a site means toward the attackers and more than 6 m away (1.6888ms)
✔ the round clock reads after the plant once 100 s have passed (0.6463ms)
ℹ tests 22
ℹ suites 0
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1116.1358
```

```text
All 22 unit tests passed with no failures.
```

### Ran npx tsc -b

```text
The TypeScript build completed successfully with no output.
```

## Thinking

Agent filtering is verified end to end by the unit suite, including roster-only matching and per-round counts, and TypeScript reports no errors. I’m checking the working-tree diff and protected data directory before wrapping up.

### Ran git status --short -- derived

```text
The protected data directory has no reported working-tree changes.
```

### Ran git status --short

```text
 M src/App.tsx
 M src/engine/scout.ts
 M test/scout.test.ts
 M tsconfig.tsbuildinfo
?? .idea/workspace.xml
```

```text
The working tree shows changes to three source and test files, the TypeScript build information file, and one untracked workspace file.
```

### Ran git diff --check

```text
warning: in the working copy of 'src/App.tsx', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'test/scout.test.ts', LF will be replaced by CRLF the next time Git touches it
```

```text
The diff check completed successfully with no reported errors. Git noted line-ending conversion warnings for two files.
```

### Ran git diff -- src/App.tsx src/engine/scout.ts test/scout.test.ts

```text
warning: in the working copy of 'src/App.tsx', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'test/scout.test.ts', LF will be replaced by CRLF the next time Git touches it
diff --git a/src/App.tsx b/src/App.tsx
index 5b76ad0..567503c 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -6,6 +6,7 @@ import { MapView, type MapDot, type MapMarker } from './components/MapView';
 import { EvidenceList } from './components/Evidence';
 import { abilityName, agentName, type AbilityCategory } from './engine/abilities';
 import {
+  agentsPlayed,
   clockLabel,
   collectRounds,
   operatorProfile,
@@ -74,6 +75,7 @@ export function App() {
   const [pistolRounds, setPistolRounds] = useState(false);
   const [recent, setRecent] = useState<'all' | '2026'>('all');
   const [patch, setPatch] = useState('');
+  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
   const [tab, setTab] = useState<Tab>('prep');
   const [lens, setLens] = useState<Lens>('placeable');
   const [selected, setSelected] = useState<string | null>(null);
@@ -146,19 +148,26 @@ export function App() {
   }, [maps, map]);
 
   useEffect(() => setPatch(''), [teamId]);
-  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, patch, tab]);
-
-  const rounds = useMemo(
+  useEffect(() => setSelectedAgents([]), [teamId, map]);
+  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, patch, selectedAgents, tab]);
+
+  const roundFilter = {
+    map,
+    side: side === 'both' ? undefined : side,
+    games: patchGameIds,
+    minLoadout: fullBuy ? FULL_BUY : undefined,
+    rounds: pistolRounds ? PISTOL_ROUNDS : undefined
+  };
+  const agentSample = useMemo(
     () =>
-      collectRounds(files, teamId, {
-        map,
-        side: side === 'both' ? undefined : side,
-        games: patchGameIds,
-        minLoadout: fullBuy ? FULL_BUY : undefined,
-        rounds: pistolRounds ? PISTOL_ROUNDS : undefined
-      }),
+      collectRounds(files, teamId, roundFilter),
     [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds]
   );
+  const agentChoices = useMemo(() => agentsPlayed(agentSample, teamId), [agentSample, teamId]);
+  const rounds = useMemo(
+    () => collectRounds(files, teamId, { ...roundFilter, agents: selectedAgents }),
+    [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds, selectedAgents]
+  );
   const spots = useMemo(() => utilitySpots(rounds, teamId, { categories: LENS[lens].cats }), [rounds, teamId, lens]);
   const op = useMemo(() => operatorProfile(rounds, teamId), [rounds, teamId]);
   const placeable = useMemo(() => (lens === 'placeable' ? spots : utilitySpots(rounds, teamId, { categories: ['placeable'] })), [lens, spots, rounds, teamId]);
@@ -169,7 +178,7 @@ export function App() {
   const sideArg = side === 'both' ? undefined : side;
   const tName = teamName(teamId);
   const evidenceFileName = `sightline-${tName}-${titleCase(map)}`.toLowerCase().replace(/\s+/g, '-') + '.csv';
-  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}`;
+  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}${selectedAgents.length ? `, with ${selectedAgents.map(agentName).join(' + ')}` : ''}`;
   const counters = antiStratFindings(tName, sideArg, rounds, teamId, op, placeable, ctx, playerName);
   const habitList: HabitView[] = (sideArg ? [sideArg] : (['defender', 'attacker'] as Side[])).flatMap((s) => {
     const r = sideArg ? rounds : rounds.filter((x) => x.side === s);
@@ -275,6 +284,25 @@ export function App() {
           </label>
         </section>
 
+        <section className="flex flex-wrap items-center gap-2 text-sm print:hidden">
+          <span className="mr-1 text-slate-400">Agents</span>
+          {agentChoices.length ? agentChoices.slice(0, 10).map(({ agent, rounds: count }) => (
+            <button
+              key={agent}
+              className={`chip ${selectedAgents.includes(agent) ? 'chip-on' : ''}`}
+              aria-pressed={selectedAgents.includes(agent)}
+              onClick={() => setSelectedAgents((current) => current.includes(agent)
+                ? current.filter((selectedAgent) => selectedAgent !== agent)
+                : [...current, agent])}
+            >
+              {agentName(agent)} {count}
+            </button>
+          )) : <span className="text-slate-500">No agents in this sample.</span>}
+          {selectedAgents.length > 0 && (
+            <button className="chip" onClick={() => setSelectedAgents([])}>Clear</button>
+          )}
+        </section>
+
         <section className="flex flex-wrap items-center gap-2 text-sm">
           <span className="rounded-md bg-slate-800 px-2 py-1 text-slate-200">
             Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches{filterLabel}
diff --git a/src/engine/scout.ts b/src/engine/scout.ts
index d5083f0..d196271 100644
--- a/src/engine/scout.ts
+++ b/src/engine/scout.ts
@@ -1,7 +1,7 @@
 // Scouting engine: turns rounds of one team into tendencies with the evidence behind them.
 // Pure functions, no DOM, so they are unit tested with node --test.
 
-import type { Cast, Kill, ScoutRound, SeriesFile, Side, XY } from '../data/types.ts';
+import type { Cast, Kill, Round, ScoutRound, SeriesFile, Side, XY } from '../data/types.ts';
 import { abilityCategory, castSpotIsPlacement, type AbilityCategory } from './abilities.ts';
 
 export interface RoundFilter {
@@ -10,6 +10,7 @@ export interface RoundFilter {
   opponents?: string[];
   games?: Set<string>;
   rounds?: number[];
+  agents?: string[];
   /** ISO date; rounds from series scheduled before it are dropped */
   since?: string;
   /** only rounds where the scouted team spent at least this much on loadout */
@@ -18,6 +19,26 @@ export interface RoundFilter {
 
 export const PISTOL_ROUNDS = [1, 13];
 
+function teamAgents(round: Round, teamId: string): Set<string> {
+  const agents = new Set<string>();
+  for (const player of Object.values(round.players)) {
+    if (player.team === teamId && player.agent) agents.add(player.agent);
+  }
+  return agents;
+}
+
+export function agentsPlayed(rounds: ScoutRound[], teamId: string): { agent: string; rounds: number }[] {
+  const counts = new Map<string, number>();
+  for (const scoutRound of rounds) {
+    for (const agent of teamAgents(scoutRound.round, teamId)) {
+      counts.set(agent, (counts.get(agent) ?? 0) + 1);
+    }
+  }
+  return [...counts]
+    .map(([agent, rounds]) => ({ agent, rounds }))
+    .sort((a, b) => b.rounds - a.rounds || a.agent.localeCompare(b.agent));
+}
+
 /** Every round the team played in the given series, seen from its side. */
 export function collectRounds(series: SeriesFile[], teamId: string, filter: RoundFilter = {}): ScoutRound[] {
   const out: ScoutRound[] = [];
@@ -32,6 +53,10 @@ export function collectRounds(series: SeriesFile[], teamId: string, filter: Roun
         const side = r.sides[teamId];
         if (!side) continue;
         if (filter.side && side !== filter.side) continue;
+        if (filter.agents?.length) {
+          const agents = teamAgents(r, teamId);
+          if (!filter.agents.every((agent) => agents.has(agent))) continue;
+        }
         const opponent = Object.keys(r.sides).find((t) => t !== teamId) ?? '';
         if (filter.opponents?.length && !filter.opponents.includes(opponent)) continue;
         if (filter.minLoadout && (r.loadout[teamId] ?? 0) < filter.minLoadout) continue;
@@ -184,8 +209,7 @@ export function utilitySpots(rounds: ScoutRound[], teamId: string, opts: Utility
   const agentRounds = new Map<string, number>();
 
   for (const r of rounds) {
-    const agents = new Set<string>();
-    for (const p of Object.values(r.round.players)) if (p.team === teamId && p.agent) agents.add(p.agent);
+    const agents = teamAgents(r.round, teamId);
     for (const a of agents) agentRounds.set(a, (agentRounds.get(a) ?? 0) + 1);
     for (const c of r.round.casts as Cast[]) {
       const [t, pid, ability, pos] = c;
diff --git a/test/scout.test.ts b/test/scout.test.ts
index 5ad2ce1..c83dfad 100644
--- a/test/scout.test.ts
+++ b/test/scout.test.ts
@@ -3,6 +3,7 @@ import { test } from 'node:test';
 import assert from 'node:assert/strict';
 import type { DataIndex, Round, SeriesFile } from '../src/data/types.ts';
 import {
+  agentsPlayed,
   clockLabel,
   clusterEvidence,
   collectRounds,
@@ -89,6 +90,26 @@ test('collectRounds keeps the scouted side and opponent', () => {
   assert.equal(collectRounds([twoGames], T, { games: new Set() }).length, 0);
 });
 
+test('agent filters require every selected teammate agent and count each agent once per round', () => {
+  const rounds = fixture.games[0].rounds.map((r) => ({ ...r, players: { ...r.players } }));
+  rounds[1].players.a2 = { ...rounds[1].players.a2, agent: null };
+  rounds[2].players.a2 = { ...rounds[2].players.a2, agent: 'cypher' };
+  rounds[3].players.a1 = { ...rounds[3].players.a1, agent: 'viper' };
+  rounds[3].players.b1 = { ...rounds[3].players.b1, agent: 'cypher' };
+  const lineups = { ...fixture, games: [{ ...fixture.games[0], rounds }] };
+
+  assert.deepEqual(collectRounds([lineups], T, { agents: ['cypher'] }).map((r) => r.round.n), [1, 2, 3, 5]);
+  assert.deepEqual(collectRounds([lineups], T, { agents: ['cypher', 'jett'] }).map((r) => r.round.n), [1, 5]);
+  assert.equal(collectRounds([lineups], T, { agents: ['cypher', 'viper'] }).length, 0);
+  assert.equal(collectRounds([lineups], T, { agents: ['cypher', 'sova'] }).length, 0);
+  assert.equal(collectRounds([lineups], T, { agents: [] }).length, 5);
+  assert.deepEqual(agentsPlayed(collectRounds([lineups], T), T), [
+    { agent: 'cypher', rounds: 4 },
+    { agent: 'jett', rounds: 3 },
+    { agent: 'viper', rounds: 1 }
+  ]);
+});
+
 test('patch helpers count team games and sort numeric versions newest first', () => {
   assert.deepEqual(patchesOf(patchFixture, T), [
     { patch: '12.11', games: 1 },
```

```text
The diff review confirmed the agent-filtering changes and related test coverage. The command succeeded, but the protected data directory status was not shown.
```

## Thinking

The feature changes are clean and the protected data folder has no modifications. I’m removing the build-generated `tsconfig.tsbuildinfo` difference from the working tree, then I’ll confirm only the intended files remain changed.

### Ran git restore -- 'tsconfig.tsbuildinfo'

```text
The generated build cache was restored successfully with no command errors.
```

### Ran git status --short -- derived

```text
No changes were reported in the checked area.
```

### Ran git status --short

```text
 M src/App.tsx
 M src/engine/scout.ts
 M test/scout.test.ts
?? .idea/workspace.xml
```

```text
Git status shows three modified files and one untracked workspace file.
```

## Task result

Implemented agent-composition filtering for map scouting while keeping the existing filters and separate multi-map match prep behavior intact.

### Changes
- Added all-of agent roster matching to `collectRounds` and shared deduplicated round counts through `agentsPlayed`.
- Added up to ten ranked agent toggles, a Clear action, team/map reset behavior, and selected agents in sample labels.
- Added hand-made tests for single and combined selections, opponents/split lineups, missing agents, empty selection, and per-round deduplication.

### Verification
- `npm run test:unit` — passed, 22 tests.
- `npx tsc -b` and `git diff --check` — passed; `derived/` unchanged.

### Notes
- Left the unrelated untracked `.idea/workspace.xml` untouched.
