// Ability catalogue. The category says how much the cast position tells a coach.
//
// placeable: set down by the caster or thrown a few metres, so the cast spot is close to where the
//            utility sits (trapwires, alarm bots, Vyse walls, Chamber trips...). These are the
//            category brief's top priority.
// recon:     info utility; the cast spot is where the info was gathered from.
// smoke, flash, stall: thrown or placed at range. GRID gives no landing spot, so the app shows them
//            as "cast from" positions, never as landing spots.
// mobility, ultimate, other: shown in counts only.

export type AbilityCategory =
  | 'placeable'
  | 'recon'
  | 'smoke'
  | 'flash'
  | 'stall'
  | 'mobility'
  | 'ultimate'
  | 'other';

const CATEGORY: Record<string, AbilityCategory> = {
  // placeable / sentinel setups
  trapwire: 'placeable', spycam: 'placeable', 'cyber-cage': 'placeable',
  alarmbot: 'placeable', turret: 'placeable', nanoswarm: 'placeable',
  trademark: 'placeable', rendezvous: 'placeable',
  'barrier-mesh': 'placeable', 'sonic-sensor': 'placeable', gravnet: 'placeable',
  razorvine: 'placeable', shear: 'placeable', 'arc-rose': 'placeable',
  'barrier-orb': 'placeable', wingman: 'placeable',
  // recon
  'recon-bolt': 'recon', 'owl-drone': 'recon', haunt: 'recon', prowler: 'recon',
  trailblazer: 'recon', seekers: 'recon', 'stealth-drone': 'recon', 'zero-point': 'recon',
  // smokes and walls placed at range
  'dark-cover': 'smoke', 'sky-smoke': 'smoke', stars: 'smoke', 'nebula-dissipate': 'smoke',
  'poison-cloud': 'smoke', 'toxic-screen': 'smoke', cove: 'smoke', 'high-tide': 'smoke',
  ruse: 'smoke', cloudburst: 'smoke',
  // flashes
  flashpoint: 'flash', paranoia: 'flash', curveball: 'flash', blindside: 'flash',
  leer: 'flash', 'guiding-light': 'flash', 'flash-drive': 'flash', dizzy: 'flash',
  // stall, damage, crowd control
  'fault-line': 'stall', aftershock: 'stall', 'rolling-thunder': 'ultimate',
  incendiary: 'stall', 'snake-bite': 'stall', 'mosh-pit': 'stall', 'paint-shells': 'stall',
  'frag-ment': 'stall', 'shock-bolt': 'stall', 'special-delivery': 'stall',
  'guided-salvo': 'stall', 'boom-bot': 'stall', cascade: 'stall', 'gravity-well': 'stall',
  'nova-pulse': 'stall', 'slow-orb': 'stall', thrash: 'stall', 'null-cmd': 'ultimate',
  'blast-pack': 'mobility', undercut: 'stall', 'double-tap': 'other', meddle: 'stall',
  saturate: 'stall', refract: 'mobility',
  // mobility
  tailwind: 'mobility', updraft: 'mobility', 'shrouded-step': 'mobility',
  'from-the-shadows': 'ultimate', 'high-gear': 'mobility', 'fast-lane': 'smoke',
  'relay-bolt': 'stall', gatecrash: 'mobility', 'dimensional-drift': 'ultimate',
  fakeout: 'flash', 'light-speed': 'mobility', 'convergent-paths': 'ultimate',
  'hot-hands': 'stall', blaze: 'smoke',
  // ultimates
  'orbital-strike': 'ultimate', showstopper: 'ultimate', "hunter's-fury": 'ultimate',
  headhunter: 'other', 'tour-de-force': 'ultimate', 'viper\'s-pit': 'ultimate',
  annihilation: 'ultimate', reckoning: 'ultimate', 'steel-garden': 'ultimate',
  lockdown: 'ultimate', nightfall: 'ultimate', 'kill-contract': 'ultimate',
  armageddon: 'ultimate', 'neural-theft': 'ultimate', resurrection: 'ultimate',
  'bladestorm': 'ultimate', 'not-dead-yet': 'ultimate', 'pick-me-up': 'mobility',
  regrowth: 'other', 'healing-orb': 'other', 'stim-beacon': 'other',
  devour: 'other', dismiss: 'mobility', 'run-it-back': 'ultimate', contingency: 'smoke',
  'astral-form': 'other', 'cosmic-divide': 'ultimate', 'empress': 'ultimate',
  'overdrive': 'ultimate', seize: 'stall'
};

/** Placeable ultimates that are still set down by the caster: keep them on the placement map. */
const PLACED_ULTS = new Set(['lockdown', 'steel-garden']);

export function abilityCategory(id: string): AbilityCategory {
  return CATEGORY[id] ?? 'other';
}

/** True when the cast spot is a fair stand-in for where the utility sits. */
export function castSpotIsPlacement(id: string): boolean {
  return abilityCategory(id) === 'placeable' || PLACED_ULTS.has(id);
}

export function abilityName(id: string): string {
  return id
    .split('-')
    .map((w) => (w === 'cmd' ? 'CMD' : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

export function agentName(id: string | null | undefined): string {
  if (!id) return 'Unknown';
  if (id === 'kay/o') return 'KAY/O';
  return id[0].toUpperCase() + id.slice(1);
}

export const CATEGORY_LABEL: Record<AbilityCategory, string> = {
  placeable: 'Placeable / sentinel',
  recon: 'Recon',
  smoke: 'Smokes and walls',
  flash: 'Flashes',
  stall: 'Stall and damage',
  mobility: 'Mobility',
  ultimate: 'Ultimates',
  other: 'Other'
};
