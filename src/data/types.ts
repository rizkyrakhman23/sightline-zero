// Shapes of the files written by pipeline/extract.py and pipeline/build_index.py.

export type XY = [number, number];
export type Side = 'attacker' | 'defender';

/** [seconds since buy phase ended, killer id, victim id, weapon, killer position, victim position] */
export type Kill = [number, string, string, string | null, XY | null, XY | null];
/** [seconds since buy phase ended, player id, ability id, position, aim yaw in degrees, source]
 *  source: 's' supplement position, 'g' GRID position, 'x' supplement-only cast GRID did not report */
export type Cast = [number, string, string, XY | null, number | null, 's' | 'g' | 'x'];

export interface RoundPlayer {
  team: string;
  agent: string | null;
  inv: string[];
  spawn: XY | null;
}

export interface Round {
  n: number;
  t0: number;
  t1: number;
  t2: number;
  winner: string;
  winType: string | null;
  sides: Record<string, Side>;
  loadout: Record<string, number>;
  players: Record<string, RoundPlayer>;
  plant: [number, string, XY | null] | null;
  kills: Kill[];
  casts: Cast[];
}

export interface Game {
  id: string;
  map: string;
  rounds: Round[];
}

export interface SeriesFile {
  series_id: string;
  event: string;
  stage: string;
  date: string;
  games: Game[];
  teams: Record<string, string>;
  players: Record<string, string>;
}

export interface IndexGame {
  id: string;
  map: string;
  patch: string | null;
  rounds: number;
  teams: string[];
  score: Record<string, number>;
}

export interface IndexSeries {
  id: string;
  event: string;
  stage: string;
  date: string;
  teams: Record<string, string>;
  games: IndexGame[];
}

export interface IndexTeam {
  id: string;
  name: string;
  names: string[];
  series: number;
  events: string[];
}

export interface Site {
  id: string;
  x: number;
  y: number;
  plants: number;
}

export interface MapInfo {
  bounds: { min: { x: number; y: number }; max: { x: number; y: number } } | null;
  cell: number;
  cells: [number, number, number][];
  sites: Site[];
  spawn: Partial<Record<Side, XY>>;
}

export interface DataIndex {
  series: IndexSeries[];
  teams: IndexTeam[];
  players: Record<string, { name: string; team: string; agents: Record<string, number> }>;
  abilities: Record<string, Record<string, number>>;
  maps: Record<string, MapInfo>;
}

/** One round seen from the scouted team's point of view. */
export interface ScoutRound {
  seriesId: string;
  event: string;
  date: string;
  gameId: string;
  map: string;
  opponent: string;
  side: Side;
  won: boolean;
  round: Round;
}
