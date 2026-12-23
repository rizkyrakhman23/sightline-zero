import type { Evidence } from './scout.ts';
import { clockLabel } from './scout.ts';

const HEADERS = ['date', 'opponent', 'map', 'round', 'side', 'round clock', 'player', 'UTC time', 'result'];

function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function evidenceToCsv(
  items: Evidence[],
  teamName: (id: string) => string,
  playerName: (id: string) => string
): string {
  const rows = items.map((item) => [
    item.date.slice(0, 10),
    teamName(item.opponent),
    item.map,
    String(item.round),
    item.side,
    clockLabel(item.t).replace(' on the round clock', ''),
    playerName(item.player),
    new Date(item.at).toISOString().slice(11, 19),
    item.won ? 'won' : 'lost'
  ]);
  return [HEADERS, ...rows].map((row) => row.map(csvField).join(',')).join('\n');
}