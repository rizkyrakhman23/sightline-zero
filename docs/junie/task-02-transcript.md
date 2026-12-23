# Session transcript (task 02)

Exported from Junie session session-261223-123004-69u8 (WebStorm 2026.3.2). Task 01 is in task-01-transcript.md.

## User

Do the task in docs/junie/task-02-patch-filter.md

### Setup MCP figma-desktop-mcp failed

```text
MCP server 'figma-desktop-mcp' unavailable: state: FAILED; error: Expected status code 200 but was 502
```

## Thinking

I’ll check the patch-filter requirements against the existing pipeline and scouting controls, without opening or printing licensed match data.

## Thinking

I’m opening the patch-filter task brief to understand the requested behavior and constraints before changing the filter.

### Read docs\junie\task-02-patch-filter.md

### Searched collectRounds|SeriesFile|buildMatchPrep

```text
src\engine\matchprep.ts [2—6]
src\engine\matchprep.ts [3—7]
src\engine\matchprep.ts [69—73]
src\engine\matchprep.ts [73—77]
src\engine\matchprep.ts [74—78]
src\engine\matchprep.ts [95—99]
src\engine\matchprep.ts [119—123]
```

### Read src\App.tsx [582-695]

### Ran git 'status' '--short'

```text
?? .idea/workspace.xml
```

```text
Git status shows one untracked workspace configuration file.
```

### Read src\engine\matchprep.ts

## Junie

A plan was created to filter scouting by the selected patch and newer versions, update the related controls, and verify the changes with tests and type checking.

## Thinking

I’m checking only `docs/junie/task-02-patch-filter.md` to resolve exact UI and cutoff behavior, then I’ll implement directly against the plan.

### Read docs\junie\task-02-patch-filter.md

## Thinking

`App.tsx` already owns the index and selected team, while match prep receives the loaded series separately. I’m locating its exact inputs so the patch cutoff stays consistent without changing unrelated views.

### Searched const fixture: SeriesFile|const fixture: DataIndex|DataIndex

```text
test\scout.test.ts [39—43]
```

### Searched export function buildMatchPrep|interface MatchPrep|type MatchPrep

```text
src\engine\demo.ts [8—12]
src\engine\matchprep.ts [46—50]
src\engine\matchprep.ts [69—73]
```

### Searched function MatchPrepTab|buildMatchPrep|MatchPrepTab|teamSeries|gamesOnPatches|patchesOf

```text
src\App.tsx [19—23]
src\App.tsx [103—107]
src\App.tsx [112—122]
src\App.tsx [124—134]
src\App.tsx [278—282]
src\App.tsx [569—573]
src\App.tsx [601—605]
src\engine\matchprep.ts [69—73]
```

### Read src\data\types.ts

### Read src\App.tsx [550-670]

### Read src\engine\matchprep.ts

## Thinking

I’m extending `test/scout.test.ts` with hand-made index games that cover numeric patch ordering, null patches, team scoping, exact game selection, and an empty set. These checks will pin the helper behavior before I wire the picker.

### Edited test\scout.test.ts +33 -1

#### test\scout.test.ts

```diff
--- a/test\scout.test.ts
+++ b/test\scout.test.ts
@@ -1,7 +1,7 @@
 // Unit tests with a tiny hand-made fixture. The fixture is NOT GRID data; it only exercises the math.
 import { test } from 'node:test';
 import assert from 'node:assert/strict';
-import type { Round, SeriesFile } from '../src/data/types.ts';
+import type { DataIndex, Round, SeriesFile } from '../src/data/types.ts';
 import {
   clockLabel,
   clusterEvidence,

@@ -13,6 +13,7 @@
 import { describePlace, operatorFindings, utilityFindings } from '../src/engine/report.ts';
 import { abilityName, castSpotIsPlacement } from '../src/engine/abilities.ts';
 import { evidenceToCsv } from '../src/engine/evidenceCsv.ts';
+import { gamesOnPatches, patchesOf } from '../src/engine/patches.ts';
 
 const T = 'team-a';
 const O = 'team-b';

@@ -54,6 +55,23 @@
   }]
 };
 
+const patchFixture: DataIndex = {
+  series: [{
+    id: 'patch-series', event: 'Fixture Cup', stage: 'Groups', date: '2026-01-01T00:00:00Z',
+    teams: { [T]: 'Team A', [O]: 'Team B' },
+    games: [
+      { id: 'patch-9', map: 'lotus', patch: '12.9', rounds: 5, teams: [T, O], score: {} },
+      { id: 'patch-11', map: 'lotus', patch: '12.11', rounds: 5, teams: [T, O], score: {} },
+      { id: 'patch-null', map: 'lotus', patch: null, rounds: 5, teams: [T], score: {} },
+      { id: 'opponent-patch', map: 'lotus', patch: '13.1', rounds: 5, teams: [O], score: {} }
+    ]
+  }],
+  teams: [],
+  players: {},
+  abilities: {},
+  maps: {}
+};
+
 test('collectRounds keeps the scouted side and opponent', () => {
   const all = collectRounds([fixture], T);
   assert.equal(all.length, 5);

@@ -64,8 +82,22 @@
   const pistol = collectRounds([fixture], T, { rounds: [1] });
   assert.equal(pistol.length, 1);
   assert.equal(pistol[0].round.n, 1);
+  const secondGame = { ...fixture.games[0], id: 'g2' };
+  const twoGames = { ...fixture, games: [fixture.games[0], secondGame] };
+  assert.equal(collectRounds([twoGames], T).length, 10);
+  assert.equal(collectRounds([twoGames], T, { games: new Set(['g1']) }).length, 5);
+  assert.equal(collectRounds([twoGames], T, { games: new Set() }).length, 0);
 });
 
+test('patch helpers count team games and sort numeric versions newest first', () => {
+  assert.deepEqual(patchesOf(patchFixture, T), [
+    { patch: '12.11', games: 1 },
+    { patch: '12.9', games: 1 }
+  ]);
+  assert.deepEqual([...gamesOnPatches(patchFixture, ['12.11'])], ['patch-11']);
+  assert.deepEqual([...gamesOnPatches(patchFixture, [])], []);
+});
+
 test('evidence exports as escaped CSV with displayed names and times', () => {
   const item: Evidence = {
     seriesId: 's', gameId: 'g', map: 'lotus', date: '2026-01-01T00:00:00Z', event: 'Fixture Cup',
```

## Thinking

Patch filtering will remain index-driven, while the loaded round files stay untouched. The only other engine change is an optional game-ID filter so each scouting view uses the same patch cutoff.

### Edited 4 files

#### src\engine\patches.ts

```diff
--- a/src\engine\patches.ts
+++ b/src\engine\patches.ts
@@ -1,0 +1,33 @@
+import type { DataIndex } from '../data/types.ts';
+
+function comparePatchVersions(a: string, b: string): number {
+  const aParts = a.split('.').map(Number);
+  const bParts = b.split('.').map(Number);
+  for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
+    const difference = (bParts[i] ?? 0) - (aParts[i] ?? 0);
+    if (difference) return difference;
+  }
+  return 0;
+}
+
+export function patchesOf(index: DataIndex, teamId: string): { patch: string; games: number }[] {
+  const counts = new Map<string, number>();
+  for (const series of index.series) {
+    for (const game of series.games) {
+      if (!game.teams.includes(teamId) || game.patch === null) continue;
+      counts.set(game.patch, (counts.get(game.patch) ?? 0) + 1);
+    }
+  }
+  return [...counts].map(([patch, games]) => ({ patch, games })).sort((a, b) => comparePatchVersions(a.patch, b.patch));
+}
+
+export function gamesOnPatches(index: DataIndex, patches: string[]): Set<string> {
+  const selected = new Set(patches);
+  const games = new Set<string>();
+  for (const series of index.series) {
+    for (const game of series.games) {
+      if (game.patch !== null && selected.has(game.patch)) games.add(game.id);
+    }
+  }
+  return games;
+}
```

#### src\engine\scout.ts

```diff
--- a/src\engine\scout.ts
+++ b/src\engine\scout.ts
@@ -8,6 +8,7 @@
   map?: string;
   side?: Side;
   opponents?: string[];
+  games?: Set<string>;
   rounds?: number[];
   /** ISO date; rounds from series scheduled before it are dropped */
   since?: string;

@@ -26,6 +27,7 @@
     for (const g of s.games) {
       if (filter.map && g.map !== filter.map) continue;
       for (const r of g.rounds) {
+        if (filter.games && !filter.games.has(g.id)) continue;
         if (filter.rounds && !filter.rounds.includes(r.n)) continue;
         const side = r.sides[teamId];
         if (!side) continue;
```

#### src\engine\matchprep.ts

```diff
--- a/src\engine\matchprep.ts
+++ b/src\engine\matchprep.ts
@@ -78,12 +78,19 @@
   siteNames: Record<string, Record<string, string>>;
   teamName: (id: string) => string;
   playerName: (id: string) => string;
+  games?: Set<string>;
   maps?: number;
 }): MatchPrepModel {
   const { index, themId, usId, baselines, teamName, playerName } = opts;
   const themName = teamName(themId);
   const count: Record<string, number> = {};
-  for (const s of opts.them) for (const g of s.games) count[g.map] = (count[g.map] ?? 0) + 1;
+  const themMatches = opts.them.filter((s) => !opts.games || s.games.some((g) => opts.games!.has(g.id)));
+  for (const s of themMatches) {
+    for (const g of s.games) {
+      if (opts.games && !opts.games.has(g.id)) continue;
+      count[g.map] = (count[g.map] ?? 0) + 1;
+    }
+  }
   const top = Object.entries(count)
     .filter(([m]) => index.maps[m])
     .sort((a, b) => b[1] - a[1])

@@ -94,7 +101,7 @@
     const info = index.maps[map];
     const ctx: PlaceContext = { sites: info.sites, spawn: info.spawn, siteNames: opts.siteNames[map] ?? {} };
     const side = (s: Side): SidePrep & { evidence: (Evidence & { why: string })[] } => {
-      const r = collectRounds(opts.them, themId, { map, side: s });
+      const r = collectRounds(themMatches, themId, { map, side: s, games: opts.games });
       rounds += r.length;
       const op = operatorProfile(r, themId);
       const placeable = utilitySpots(r, themId, { categories: ['placeable'] });

@@ -118,7 +125,7 @@
     const ours: HabitView[] = [];
     let oursRounds = 0;
     for (const s of ['defender', 'attacker'] as Side[]) {
-      const r = collectRounds(opts.us, usId, { map, side: s });
+      const r = collectRounds(opts.us, usId, { map, side: s, games: opts.games });
       oursRounds += r.length;
       if (r.length < 12) continue;
       const op = operatorProfile(r, usId);

@@ -129,7 +136,7 @@
     return { map, games, defence, attack, ours, oursRounds, vod: vodList([...defEvidence, ...atkEvidence], teamName) };
   });
 
-  return { us: teamName(usId), them: themName, rounds, matches: opts.them.length, maps };
+  return { us: teamName(usId), them: themName, rounds, matches: themMatches.length, maps };
 }
 
 /** The most recent moments behind the top findings: newest first, one per match before a second from the same match. */
```

#### src\App.tsx

```diff
--- a/src\App.tsx
+++ b/src\App.tsx
@@ -19,6 +19,7 @@
 import { habits, type Baselines } from './engine/predictability';
 import { openings, operatorEarlyDeath, plantSites } from './engine/antistrat';
 import { buildMatchPrep, habitViews, type HabitView, type MatchPrepModel } from './engine/matchprep';
+import { gamesOnPatches, patchesOf } from './engine/patches';
 import { FindingList, HabitRow, Section } from './components/Findings';
 import { CounterTab, HabitsTab } from './components/CounterTab';
 import { MatchPrepView } from './components/MatchPrep';

@@ -72,6 +73,7 @@
   const [fullBuy, setFullBuy] = useState(false);
   const [pistolRounds, setPistolRounds] = useState(false);
   const [recent, setRecent] = useState<'all' | '2026'>('all');
+  const [patch, setPatch] = useState('');
   const [tab, setTab] = useState<Tab>('prep');
   const [lens, setLens] = useState<Lens>('placeable');
   const [selected, setSelected] = useState<string | null>(null);

@@ -102,6 +104,14 @@
   const teamName = (id: string) => index?.teams.find((t) => t.id === id)?.name ?? id;
   const playerName = (id: string) => index?.players[id]?.name ?? id;
 
+  const teamPatches = useMemo(() => (index ? patchesOf(index, teamId) : []), [index, teamId]);
+  const patchGameIds = useMemo(() => {
+    if (!index || !patch) return undefined;
+    const selectedIndex = teamPatches.findIndex((entry) => entry.patch === patch);
+    if (selectedIndex < 0) return undefined;
+    return gamesOnPatches(index, teamPatches.slice(0, selectedIndex + 1).map((entry) => entry.patch));
+  }, [index, teamPatches, patch]);
+
   const teamSeries = useMemo(
     () =>
       (index?.series ?? []).filter(

@@ -127,14 +137,20 @@
 
   const maps = useMemo(() => {
     const count: Record<string, number> = {};
-    for (const s of teamSeries) for (const g of s.games) count[g.map] = (count[g.map] ?? 0) + 1;
+    for (const s of teamSeries) {
+      for (const g of s.games) {
+        if (patchGameIds && !patchGameIds.has(g.id)) continue;
+        count[g.map] = (count[g.map] ?? 0) + 1;
+      }
+    }
     return Object.entries(count).sort((a, b) => b[1] - a[1]);
-  }, [teamSeries]);
+  }, [teamSeries, patchGameIds]);
 
   useEffect(() => {
     if (maps.length && !maps.some(([m]) => m === map)) setMap(maps[0][0]);
   }, [maps, map]);
 
+  useEffect(() => setPatch(''), [teamId]);
   useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, tab]);
 
   const rounds = useMemo(

@@ -142,10 +158,11 @@
       collectRounds(files, teamId, {
         map,
         side: side === 'both' ? undefined : side,
+        games: patchGameIds,
         minLoadout: fullBuy ? FULL_BUY : undefined,
         rounds: pistolRounds ? PISTOL_ROUNDS : undefined
       }),
-    [files, teamId, map, side, fullBuy, pistolRounds]
+    [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds]
   );
   const spots = useMemo(() => utilitySpots(rounds, teamId, { categories: LENS[lens].cats }), [rounds, teamId, lens]);
   const op = useMemo(() => operatorProfile(rounds, teamId), [rounds, teamId]);

@@ -157,6 +174,7 @@
   const sideArg = side === 'both' ? undefined : side;
   const tName = teamName(teamId);
   const evidenceFileName = `sightline-${tName}-${titleCase(map)}`.toLowerCase().replace(/\s+/g, '-') + '.csv';
+  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}`;
   const counters = antiStratFindings(tName, sideArg, rounds, teamId, op, placeable, ctx, playerName);
   const habitList: HabitView[] = (sideArg ? [sideArg] : (['defender', 'attacker'] as Side[])).flatMap((s) => {
     const r = sideArg ? rounds : rounds.filter((x) => x.side === s);

@@ -236,6 +254,14 @@
               <button className={`chip ${recent === '2026' ? 'chip-on' : ''}`} onClick={() => setRecent('2026')}>2026 only</button>
             </div>
           </Field>
+          <Field label="Patch">
+            <select className="sel" value={patch} onChange={(e) => setPatch(e.target.value)}>
+              <option value="">All patches</option>
+              {teamPatches.map((entry) => (
+                <option key={entry.patch} value={entry.patch}>{entry.patch} ({entry.games} maps)</option>
+              ))}
+            </select>
+          </Field>
           <label className="flex items-center gap-2 pb-1.5 text-sm text-slate-300">
             <input type="checkbox" checked={fullBuy} onChange={(e) => {
               const enabled = e.target.checked;

@@ -256,7 +282,7 @@
 
         <section className="flex flex-wrap items-center gap-2 text-sm">
           <span className="rounded-md bg-slate-800 px-2 py-1 text-slate-200">
-            Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches
+            Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches{filterLabel}
           </span>
           {loaded.done < loaded.total && (
             <span className="text-slate-400">

@@ -277,7 +303,7 @@
         </section>
 
         {tab === 'prep' ? (
-          <MatchPrepTab index={index} source={source} themId={teamId} them={files} loading={loaded.done < loaded.total} baselines={baselines} siteNames={siteNames} teamName={teamName} playerName={playerName} />
+          <MatchPrepTab index={index} source={source} themId={teamId} them={files} games={patchGameIds} loading={loaded.done < loaded.total} baselines={baselines} siteNames={siteNames} teamName={teamName} playerName={playerName} />
         ) : !info ? (
           <Splash text="No map outline for this map yet." />
         ) : tab === 'counter' ? (

@@ -314,7 +340,7 @@
         ) : (
           <ReportTab
             title={`${tName} on ${titleCase(map)}${sideArg ? ` (${sideArg === 'defender' ? 'defence' : 'attack'})` : ''}`}
-            sample={`${rounds.length} rounds, ${games} maps, ${matches} matches${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}`}
+            sample={`${rounds.length} rounds, ${games} maps, ${matches} matches${filterLabel}`}
             utility={utilityFindings(tName, map, sideArg, utilitySpots(rounds, teamId, { categories: ['placeable'] }), ctx, playerName)}
             recon={utilityFindings(tName, map, sideArg, utilitySpots(rounds, teamId, { categories: ['recon'] }), ctx, playerName, 3)}
             operator={operatorFindings(tName, map, sideArg, op, ctx, playerName)}

@@ -573,6 +599,7 @@
   source: DataSource;
   themId: string;
   them: SeriesFile[];
+  games: Set<string> | undefined;
   loading: boolean;
   baselines: Baselines | null;
   siteNames: Record<string, Record<string, string>>;

@@ -600,9 +627,9 @@
   const built = useMemo((): { model: MatchPrepModel; ms: number } | null => {
     if (!us || props.loading || !props.them.length) return null;
     const t0 = performance.now();
-    const model = buildMatchPrep({ index, themId, usId, them: props.them, us, baselines: props.baselines, siteNames: props.siteNames, teamName: props.teamName, playerName: props.playerName });
+    const model = buildMatchPrep({ index, themId, usId, them: props.them, us, games: props.games, baselines: props.baselines, siteNames: props.siteNames, teamName: props.teamName, playerName: props.playerName });
     return { model, ms: performance.now() - t0 };
-  }, [us, props.loading, props.them, index, themId, usId, props.baselines, props.siteNames]);
+  }, [us, props.loading, props.them, props.games, index, themId, usId, props.baselines, props.siteNames]);
 
   return (
     <div className="space-y-3">
```

## Thinking

`patches.ts` now excludes null patches from options and tests the `12.11` versus `12.9` ordering using synthetic data. I’m validating the full unit suite before the TypeScript build.

### Ran npm run test:unit

```text

> sightline-zero@2.0.0 test:unit
> node --experimental-strip-types --no-warnings=ExperimentalWarning --test "test/**/*.test.ts"

✔ two-proportion p-value: equal rates are luck, a 10-0 split is not (8.2699ms)
✔ plant sites: plants are split by nearest site, rounds without a plant are kept apart (26.0243ms)
✔ openings: the earliest kill decides who won the opening and who died first (4.2496ms)
✔ anti-strat: a retake that keeps failing on one site becomes a finding with both counts (15.0224ms)
✔ anti-strat: no finding when the two groups are too small to compare (1.697ms)
✔ anti-strat: a first death is compared with a teammate dying first, not with every other round (2.6866ms)
✔ predictability: plant-site habit and league percentile (3.8964ms)
✔ rounds to watch: one per match before a second from the same match (2.2717ms)
✔ opLite keeps counts and 4 m heat cells, and drops every engagement row (79.4189ms)
✔ looksAggregate rejects UTC moments and evidence rows anywhere in the tree (17.3157ms)
✔ publicPrep drops the UTC moment of every round to watch (1.5133ms)
✔ collectRounds keeps the scouted side and opponent (12.2309ms)
✔ patch helpers count team games and sort numeric versions newest first (21.8888ms)
✔ evidence exports as escaped CSV with displayed names and times (11.8187ms)
✔ a trapwire set at the same spot in 3 of 4 defence rounds is a 75% tendency (9.2044ms)
✔ clustering counts distinct rounds, not casts (1.054ms)
✔ operator profile: buy rate, holder, economy split, time window and push (3.2455ms)
✔ findings carry the sample size and say where, using the sites from the data (239.6351ms)
✔ helpers (0.7444ms)
✔ in front of a site means toward the attackers and more than 6 m away (11.1487ms)
✔ the round clock reads after the plant once 100 s have passed (6.4365ms)
ℹ tests 21
ℹ suites 0
ℹ pass 21
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2603.6797
```

```text
All 21 unit tests passed with no failures or skipped tests.
```

## Thinking

`npm run test:unit` passed all 21 tests. I’m checking `npx tsc -b` now, then I’ll inspect the final diff/status and confirm `derived/` stayed untouched.

### Ran npx tsc -b

```text
The TypeScript build completed successfully with no output.
```

## Thinking

`npx tsc -b` completed successfully. I’m verifying whitespace, the generated TypeScript build-info file, and the final working-tree scope before wrapping up.

### Ran git diff --check

```text
The diff check completed successfully with no whitespace issues reported.
```

### Ran git status --short -- derived

```text
The check found no changes under `derived/`.
```

### Ran git status --short

```text
 M src/App.tsx
 M src/engine/matchprep.ts
 M src/engine/scout.ts
 M test/scout.test.ts
 M tsconfig.tsbuildinfo
?? .idea/workspace.xml
?? src/engine/patches.ts
```

```text
The working tree includes changes to four existing source/test files, a new source file, a build-info file, and an IDE workspace file.
```

### Ran git diff -- tsconfig.tsbuildinfo

```text
diff --git a/tsconfig.tsbuildinfo b/tsconfig.tsbuildinfo
index e27aa14..3020080 100644
--- a/tsconfig.tsbuildinfo
+++ b/tsconfig.tsbuildinfo
@@ -1 +1 @@
-{"root":["./src/app.tsx","./src/main.tsx","./src/components/tacticalcanvas.tsx","./src/engine/analytics.ts","./src/engine/gridparser.ts","./src/engine/maps.ts","./src/engine/raycast.ts"],"version":"5.9.3"}
\ No newline at end of file
+{"root":["./src/app.tsx","./src/demoapp.tsx","./src/main.tsx","./src/vite-env.d.ts","./src/components/countertab.tsx","./src/components/evidence.tsx","./src/components/findings.tsx","./src/components/mapview.tsx","./src/components/matchprep.tsx","./src/data/load.ts","./src/data/types.ts","./src/engine/abilities.ts","./src/engine/antistrat.ts","./src/engine/demo.ts","./src/engine/evidencecsv.ts","./src/engine/matchprep.ts","./src/engine/patches.ts","./src/engine/predictability.ts","./src/engine/report.ts","./src/engine/scout.ts"],"version":"5.9.3"}
\ No newline at end of file
```

```text
The TypeScript build-info file changed during the successful build, and the diff check completed successfully.
```

### Ran git diff -- src/App.tsx src/engine/scout.ts src/engine/matchprep.ts test/scout.test.ts

```text
diff --git a/src/App.tsx b/src/App.tsx
index fbcd03e..01a921d 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -19,6 +19,7 @@ import { antiStratFindings, describePlace, operatorFindings, titleCase, utilityF
 import { habits, type Baselines } from './engine/predictability';
 import { openings, operatorEarlyDeath, plantSites } from './engine/antistrat';
 import { buildMatchPrep, habitViews, type HabitView, type MatchPrepModel } from './engine/matchprep';
+import { gamesOnPatches, patchesOf } from './engine/patches';
 import { FindingList, HabitRow, Section } from './components/Findings';
 import { CounterTab, HabitsTab } from './components/CounterTab';
 import { MatchPrepView } from './components/MatchPrep';
@@ -72,6 +73,7 @@ export function App() {
   const [fullBuy, setFullBuy] = useState(false);
   const [pistolRounds, setPistolRounds] = useState(false);
   const [recent, setRecent] = useState<'all' | '2026'>('all');
+  const [patch, setPatch] = useState('');
   const [tab, setTab] = useState<Tab>('prep');
   const [lens, setLens] = useState<Lens>('placeable');
   const [selected, setSelected] = useState<string | null>(null);
@@ -102,6 +104,14 @@ export function App() {
   const teamName = (id: string) => index?.teams.find((t) => t.id === id)?.name ?? id;
   const playerName = (id: string) => index?.players[id]?.name ?? id;
 
+  const teamPatches = useMemo(() => (index ? patchesOf(index, teamId) : []), [index, teamId]);
+  const patchGameIds = useMemo(() => {
+    if (!index || !patch) return undefined;
+    const selectedIndex = teamPatches.findIndex((entry) => entry.patch === patch);
+    if (selectedIndex < 0) return undefined;
+    return gamesOnPatches(index, teamPatches.slice(0, selectedIndex + 1).map((entry) => entry.patch));
+  }, [index, teamPatches, patch]);
+
   const teamSeries = useMemo(
     () =>
       (index?.series ?? []).filter(
@@ -127,14 +137,20 @@ export function App() {
 
   const maps = useMemo(() => {
     const count: Record<string, number> = {};
-    for (const s of teamSeries) for (const g of s.games) count[g.map] = (count[g.map] ?? 0) + 1;
+    for (const s of teamSeries) {
+      for (const g of s.games) {
+        if (patchGameIds && !patchGameIds.has(g.id)) continue;
+        count[g.map] = (count[g.map] ?? 0) + 1;
+      }
+    }
     return Object.entries(count).sort((a, b) => b[1] - a[1]);
-  }, [teamSeries]);
+  }, [teamSeries, patchGameIds]);
 
   useEffect(() => {
     if (maps.length && !maps.some(([m]) => m === map)) setMap(maps[0][0]);
   }, [maps, map]);
 
+  useEffect(() => setPatch(''), [teamId]);
   useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, tab]);
 
   const rounds = useMemo(
@@ -142,10 +158,11 @@ export function App() {
       collectRounds(files, teamId, {
         map,
         side: side === 'both' ? undefined : side,
+        games: patchGameIds,
         minLoadout: fullBuy ? FULL_BUY : undefined,
         rounds: pistolRounds ? PISTOL_ROUNDS : undefined
       }),
-    [files, teamId, map, side, fullBuy, pistolRounds]
+    [files, teamId, map, side, patchGameIds, fullBuy, pistolRounds]
   );
   const spots = useMemo(() => utilitySpots(rounds, teamId, { categories: LENS[lens].cats }), [rounds, teamId, lens]);
   const op = useMemo(() => operatorProfile(rounds, teamId), [rounds, teamId]);
@@ -157,6 +174,7 @@ export function App() {
   const sideArg = side === 'both' ? undefined : side;
   const tName = teamName(teamId);
   const evidenceFileName = `sightline-${tName}-${titleCase(map)}`.toLowerCase().replace(/\s+/g, '-') + '.csv';
+  const filterLabel = `${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}${patch ? `, patch ${patch} and newer` : ''}`;
   const counters = antiStratFindings(tName, sideArg, rounds, teamId, op, placeable, ctx, playerName);
   const habitList: HabitView[] = (sideArg ? [sideArg] : (['defender', 'attacker'] as Side[])).flatMap((s) => {
     const r = sideArg ? rounds : rounds.filter((x) => x.side === s);
@@ -236,6 +254,14 @@ export function App() {
               <button className={`chip ${recent === '2026' ? 'chip-on' : ''}`} onClick={() => setRecent('2026')}>2026 only</button>
             </div>
           </Field>
+          <Field label="Patch">
+            <select className="sel" value={patch} onChange={(e) => setPatch(e.target.value)}>
+              <option value="">All patches</option>
+              {teamPatches.map((entry) => (
+                <option key={entry.patch} value={entry.patch}>{entry.patch} ({entry.games} maps)</option>
+              ))}
+            </select>
+          </Field>
           <label className="flex items-center gap-2 pb-1.5 text-sm text-slate-300">
             <input type="checkbox" checked={fullBuy} onChange={(e) => {
               const enabled = e.target.checked;
@@ -256,7 +282,7 @@ export function App() {
 
         <section className="flex flex-wrap items-center gap-2 text-sm">
           <span className="rounded-md bg-slate-800 px-2 py-1 text-slate-200">
-            Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches
+            Sample: <b>{rounds.length}</b> rounds · {games} maps · {matches} matches{filterLabel}
           </span>
           {loaded.done < loaded.total && (
             <span className="text-slate-400">
@@ -277,7 +303,7 @@ export function App() {
         </section>
 
         {tab === 'prep' ? (
-          <MatchPrepTab index={index} source={source} themId={teamId} them={files} loading={loaded.done < loaded.total} baselines={baselines} siteNames={siteNames} teamName={teamName} playerName={playerName} />
+          <MatchPrepTab index={index} source={source} themId={teamId} them={files} games={patchGameIds} loading={loaded.done < loaded.total} baselines={baselines} siteNames={siteNames} teamName={teamName} playerName={playerName} />
         ) : !info ? (
           <Splash text="No map outline for this map yet." />
         ) : tab === 'counter' ? (
@@ -314,7 +340,7 @@ export function App() {
         ) : (
           <ReportTab
             title={`${tName} on ${titleCase(map)}${sideArg ? ` (${sideArg === 'defender' ? 'defence' : 'attack'})` : ''}`}
-            sample={`${rounds.length} rounds, ${games} maps, ${matches} matches${fullBuy ? ', full buys only' : pistolRounds ? ', pistol rounds only' : ''}`}
+            sample={`${rounds.length} rounds, ${games} maps, ${matches} matches${filterLabel}`}
             utility={utilityFindings(tName, map, sideArg, utilitySpots(rounds, teamId, { categories: ['placeable'] }), ctx, playerName)}
             recon={utilityFindings(tName, map, sideArg, utilitySpots(rounds, teamId, { categories: ['recon'] }), ctx, playerName, 3)}
             operator={operatorFindings(tName, map, sideArg, op, ctx, playerName)}
@@ -573,6 +599,7 @@ function MatchPrepTab(props: {
   source: DataSource;
   themId: string;
   them: SeriesFile[];
+  games: Set<string> | undefined;
   loading: boolean;
   baselines: Baselines | null;
   siteNames: Record<string, Record<string, string>>;
@@ -600,9 +627,9 @@ function MatchPrepTab(props: {
   const built = useMemo((): { model: MatchPrepModel; ms: number } | null => {
     if (!us || props.loading || !props.them.length) return null;
     const t0 = performance.now();
-    const model = buildMatchPrep({ index, themId, usId, them: props.them, us, baselines: props.baselines, siteNames: props.siteNames, teamName: props.teamName, playerName: props.playerName });
+    const model = buildMatchPrep({ index, themId, usId, them: props.them, us, games: props.games, baselines: props.baselines, siteNames: props.siteNames, teamName: props.teamName, playerName: props.playerName });
     return { model, ms: performance.now() - t0 };
-  }, [us, props.loading, props.them, index, themId, usId, props.baselines, props.siteNames]);
+  }, [us, props.loading, props.them, props.games, index, themId, usId, props.baselines, props.siteNames]);
 
   return (
     <div className="space-y-3">
diff --git a/src/engine/matchprep.ts b/src/engine/matchprep.ts
index bc413df..72cb3bb 100644
--- a/src/engine/matchprep.ts
+++ b/src/engine/matchprep.ts
@@ -78,12 +78,19 @@ export function buildMatchPrep(opts: {
   siteNames: Record<string, Record<string, string>>;
   teamName: (id: string) => string;
   playerName: (id: string) => string;
+  games?: Set<string>;
   maps?: number;
 }): MatchPrepModel {
   const { index, themId, usId, baselines, teamName, playerName } = opts;
   const themName = teamName(themId);
   const count: Record<string, number> = {};
-  for (const s of opts.them) for (const g of s.games) count[g.map] = (count[g.map] ?? 0) + 1;
+  const themMatches = opts.them.filter((s) => !opts.games || s.games.some((g) => opts.games!.has(g.id)));
+  for (const s of themMatches) {
+    for (const g of s.games) {
+      if (opts.games && !opts.games.has(g.id)) continue;
+      count[g.map] = (count[g.map] ?? 0) + 1;
+    }
+  }
   const top = Object.entries(count)
     .filter(([m]) => index.maps[m])
     .sort((a, b) => b[1] - a[1])
@@ -94,7 +101,7 @@ export function buildMatchPrep(opts: {
     const info = index.maps[map];
     const ctx: PlaceContext = { sites: info.sites, spawn: info.spawn, siteNames: opts.siteNames[map] ?? {} };
     const side = (s: Side): SidePrep & { evidence: (Evidence & { why: string })[] } => {
-      const r = collectRounds(opts.them, themId, { map, side: s });
+      const r = collectRounds(themMatches, themId, { map, side: s, games: opts.games });
       rounds += r.length;
       const op = operatorProfile(r, themId);
       const placeable = utilitySpots(r, themId, { categories: ['placeable'] });
@@ -118,7 +125,7 @@ export function buildMatchPrep(opts: {
     const ours: HabitView[] = [];
     let oursRounds = 0;
     for (const s of ['defender', 'attacker'] as Side[]) {
-      const r = collectRounds(opts.us, usId, { map, side: s });
+      const r = collectRounds(opts.us, usId, { map, side: s, games: opts.games });
       oursRounds += r.length;
       if (r.length < 12) continue;
       const op = operatorProfile(r, usId);
@@ -129,7 +136,7 @@ export function buildMatchPrep(opts: {
     return { map, games, defence, attack, ours, oursRounds, vod: vodList([...defEvidence, ...atkEvidence], teamName) };
   });
 
-  return { us: teamName(usId), them: themName, rounds, matches: opts.them.length, maps };
+  return { us: teamName(usId), them: themName, rounds, matches: themMatches.length, maps };
 }
 
 /** The most recent moments behind the top findings: newest first, one per match before a second from the same match. */
diff --git a/src/engine/scout.ts b/src/engine/scout.ts
index e8b3216..d5083f0 100644
--- a/src/engine/scout.ts
+++ b/src/engine/scout.ts
@@ -8,6 +8,7 @@ export interface RoundFilter {
   map?: string;
   side?: Side;
   opponents?: string[];
+  games?: Set<string>;
   rounds?: number[];
   /** ISO date; rounds from series scheduled before it are dropped */
   since?: string;
@@ -26,6 +27,7 @@ export function collectRounds(series: SeriesFile[], teamId: string, filter: Roun
     for (const g of s.games) {
       if (filter.map && g.map !== filter.map) continue;
       for (const r of g.rounds) {
+        if (filter.games && !filter.games.has(g.id)) continue;
         if (filter.rounds && !filter.rounds.includes(r.n)) continue;
         const side = r.sides[teamId];
         if (!side) continue;
diff --git a/test/scout.test.ts b/test/scout.test.ts
index 0a883b8..1a44451 100644
--- a/test/scout.test.ts
+++ b/test/scout.test.ts
@@ -1,7 +1,7 @@
 // Unit tests with a tiny hand-made fixture. The fixture is NOT GRID data; it only exercises the math.
 import { test } from 'node:test';
 import assert from 'node:assert/strict';
-import type { Round, SeriesFile } from '../src/data/types.ts';
+import type { DataIndex, Round, SeriesFile } from '../src/data/types.ts';
 import {
   clockLabel,
   clusterEvidence,
@@ -13,6 +13,7 @@ import {
 import { describePlace, operatorFindings, utilityFindings } from '../src/engine/report.ts';
 import { abilityName, castSpotIsPlacement } from '../src/engine/abilities.ts';
 import { evidenceToCsv } from '../src/engine/evidenceCsv.ts';
+import { gamesOnPatches, patchesOf } from '../src/engine/patches.ts';
 
 const T = 'team-a';
 const O = 'team-b';
@@ -54,6 +55,23 @@ const fixture: SeriesFile = {
   }]
 };
 
+const patchFixture: DataIndex = {
+  series: [{
+    id: 'patch-series', event: 'Fixture Cup', stage: 'Groups', date: '2026-01-01T00:00:00Z',
+    teams: { [T]: 'Team A', [O]: 'Team B' },
+    games: [
+      { id: 'patch-9', map: 'lotus', patch: '12.9', rounds: 5, teams: [T, O], score: {} },
+      { id: 'patch-11', map: 'lotus', patch: '12.11', rounds: 5, teams: [T, O], score: {} },
+      { id: 'patch-null', map: 'lotus', patch: null, rounds: 5, teams: [T], score: {} },
+      { id: 'opponent-patch', map: 'lotus', patch: '13.1', rounds: 5, teams: [O], score: {} }
+    ]
+  }],
+  teams: [],
+  players: {},
+  abilities: {},
+  maps: {}
+};
+
 test('collectRounds keeps the scouted side and opponent', () => {
   const all = collectRounds([fixture], T);
   assert.equal(all.length, 5);
@@ -64,6 +82,20 @@ test('collectRounds keeps the scouted side and opponent', () => {
   const pistol = collectRounds([fixture], T, { rounds: [1] });
   assert.equal(pistol.length, 1);
   assert.equal(pistol[0].round.n, 1);
+  const secondGame = { ...fixture.games[0], id: 'g2' };
+  const twoGames = { ...fixture, games: [fixture.games[0], secondGame] };
+  assert.equal(collectRounds([twoGames], T).length, 10);
+  assert.equal(collectRounds([twoGames], T, { games: new Set(['g1']) }).length, 5);
+  assert.equal(collectRounds([twoGames], T, { games: new Set() }).length, 0);
+});
+
+test('patch helpers count team games and sort numeric versions newest first', () => {
+  assert.deepEqual(patchesOf(patchFixture, T), [
+    { patch: '12.11', games: 1 },
+    { patch: '12.9', games: 1 }
+  ]);
+  assert.deepEqual([...gamesOnPatches(patchFixture, ['12.11'])], ['patch-11']);
+  assert.deepEqual([...gamesOnPatches(patchFixture, [])], []);
 });
 
 test('evidence exports as escaped CSV with displayed names and times', () => {
```

```text
The patch diff review completed successfully with no errors, showing team patch filtering and related tests were added. The TypeScript build passed; test execution and generated-file status were not shown.
```

## Thinking

`patch` needs to reset selected evidence just like map, side, and economy filters. I’m adding that dependency now, then I’ll rerun the required checks and revert only the build-info change generated by `tsc`.

### Edited src\App.tsx +1 -1

#### src\App.tsx

```diff
--- a/src\App.tsx
+++ b/src\App.tsx
@@ -151,7 +151,7 @@
   }, [maps, map]);
 
   useEffect(() => setPatch(''), [teamId]);
-  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, tab]);
+  useEffect(() => setSelected(null), [teamId, map, side, lens, fullBuy, pistolRounds, recent, patch, tab]);
 
   const rounds = useMemo(
     () =>
```

### Ran npm run test:unit

```text

> sightline-zero@2.0.0 test:unit
> node --experimental-strip-types --no-warnings=ExperimentalWarning --test "test/**/*.test.ts"

✔ two-proportion p-value: equal rates are luck, a 10-0 split is not (4.103ms)
✔ plant sites: plants are split by nearest site, rounds without a plant are kept apart (3.1766ms)
✔ openings: the earliest kill decides who won the opening and who died first (1.4884ms)
✔ anti-strat: a retake that keeps failing on one site becomes a finding with both counts (19.1277ms)
✔ anti-strat: no finding when the two groups are too small to compare (1.0968ms)
✔ anti-strat: a first death is compared with a teammate dying first, not with every other round (2.8841ms)
✔ predictability: plant-site habit and league percentile (3.1208ms)
✔ rounds to watch: one per match before a second from the same match (1.6711ms)
✔ opLite keeps counts and 4 m heat cells, and drops every engagement row (7.2466ms)
✔ looksAggregate rejects UTC moments and evidence rows anywhere in the tree (0.8858ms)
✔ publicPrep drops the UTC moment of every round to watch (1.5607ms)
✔ collectRounds keeps the scouted side and opponent (10.3597ms)
✔ patch helpers count team games and sort numeric versions newest first (3.8916ms)
✔ evidence exports as escaped CSV with displayed names and times (2.6226ms)
✔ a trapwire set at the same spot in 3 of 4 defence rounds is a 75% tendency (3.262ms)
✔ clustering counts distinct rounds, not casts (1.8257ms)
✔ operator profile: buy rate, holder, economy split, time window and push (3.2478ms)
✔ findings carry the sample size and say where, using the sites from the data (12.4832ms)
✔ helpers (1.452ms)
✔ in front of a site means toward the attackers and more than 6 m away (5.642ms)
✔ the round clock reads after the plant once 100 s have passed (1.7396ms)
ℹ tests 21
ℹ suites 0
ℹ pass 21
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1597.5033
```

```text
The unit test suite completed successfully with exit code 0.
```

### Ran npx tsc -b

```text
The TypeScript build completed successfully with no output.
```

## Thinking

`tsc` regenerated `tsconfig.tsbuildinfo`, which is build metadata rather than part of the feature. I’m restoring that single generated file and confirming there are no `derived/` changes or whitespace errors.

### Ran git restore -- 'tsconfig.tsbuildinfo'

```text
The generated build metadata was restored successfully. The pre-existing workspace change was left untouched.
```

### Ran git status --short

```text
 M src/App.tsx
 M src/engine/matchprep.ts
 M src/engine/scout.ts
 M test/scout.test.ts
?? .idea/workspace.xml
?? src/engine/patches.ts
```

```text
Git status shows modified application and test files, along with two untracked files.
```

### Ran git status --short -- derived

```text
No changes were reported in the checked area.
```

### Ran git diff --check

```text
The diff check completed successfully with no reported issues.
```

## Task result

Added version-aware patch filtering across scouting and match prep. The selected patch includes that patch and newer versions, with game-ID filtering and numeric version ordering.

### Changes
- Added `patchesOf` and `gamesOnPatches` helpers; team patch counts exclude null patches and sort versions numerically.
- Added the Patch selector, team-change reset, map-count filtering, sample labels, and selected-spot reset.
- Applied matching game IDs to both teams in match prep and added hand-made fixture coverage for patch and game filtering.

### Verification
- `npm run test:unit` — passed, 21 tests.
- `npx tsc -b` — passed; `git diff --check` clean; no changes under `derived/`.

### Notes
- Left the unrelated untracked `.idea/workspace.xml` untouched.
