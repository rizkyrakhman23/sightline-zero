# Junie task 03: agent filter

Read `.junie/guidelines.md` first.

## Why
The category brief also asks for filters by agent and composition. A coach who knows the opponent
will pick Viper on Lotus wants the rounds where they played Viper, not every round on Lotus.

## What to build
- In `src/engine/scout.ts`, add an optional `agents?: string[]` field to `RoundFilter`. When it is set,
  `collectRounds` keeps only rounds where the scouted team had **every** listed agent (an agent id such as `viper`).
- Add a pure function `agentsPlayed(rounds: ScoutRound[], teamId: string): { agent: string; rounds: number }[]`,
  most played first, so the picker only offers agents the team actually used in the current sample.
- In `src/App.tsx`, add an "Agents" row under the filters: one chip per agent from `agentsPlayed` with its round
  count ("Viper 41"). Clicking a chip toggles it in the filter. Show at most 10 chips. A "Clear" chip resets it.
  Reset the agent filter when the scout team or map changes.
- The sample line must say `, with Viper + Killjoy` when agents are selected.
- Use `agentName()` from `src/engine/abilities.ts` for display.

## Tests
In `test/scout.test.ts` (hand-made fixture only):
- `collectRounds` with `agents: ['cypher']` keeps the rounds where the team had Cypher; `agents: ['cypher', 'viper']` keeps none
  when no round has both.
- `agentsPlayed` counts each round once per agent.

## Done when
`npm run test:unit` and `npx tsc -b` both pass, and nothing under `derived/` is touched.
