import type { DataIndex } from '../data/types.ts';

function comparePatchVersions(a: string, b: string): number {
  const aParts = a.split('.').map(Number);
  const bParts = b.split('.').map(Number);
  for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
    const difference = (bParts[i] ?? 0) - (aParts[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

export function patchesOf(index: DataIndex, teamId: string): { patch: string; games: number }[] {
  const counts = new Map<string, number>();
  for (const series of index.series) {
    for (const game of series.games) {
      if (!game.teams.includes(teamId) || game.patch === null) continue;
      counts.set(game.patch, (counts.get(game.patch) ?? 0) + 1);
    }
  }
  return [...counts].map(([patch, games]) => ({ patch, games })).sort((a, b) => comparePatchVersions(a.patch, b.patch));
}

export function gamesOnPatches(index: DataIndex, patches: string[]): Set<string> {
  const selected = new Set(patches);
  const games = new Set<string>();
  for (const series of index.series) {
    for (const game of series.games) {
      if (game.patch !== null && selected.has(game.patch)) games.add(game.id);
    }
  }
  return games;
}

/**
 * Games on `patch` or any newer patch in the whole index. Built from every team's games,
 * so a match prep keeps Cloud9's maps on a patch the opponent never played.
 */
export function gamesFromPatch(index: DataIndex, patch: string): Set<string> {
  const games = new Set<string>();
  for (const series of index.series) {
    for (const game of series.games) {
      if (game.patch !== null && comparePatchVersions(game.patch, patch) <= 0) games.add(game.id);
    }
  }
  return games;
}
