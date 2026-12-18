// Per-game awards: the team's two traditional titles, picked by an admin on each game.
import type { Game } from './types';

export type AwardKey = 'macho' | 'wrench';
export const AWARDS: { key: AwardKey; label: string }[] = [{ key: 'macho', label: 'Macho Man' }, { key: 'wrench', label: 'Wrench' }];

/** Who has won an award, most first (ties: whoever got there first). Cancelled games don't count. */
export function awardTally(games: Game[], key: AwardKey): { playerId: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const g of games) {
    const id = g.status !== 'cancelled' ? g.awards?.[key] : undefined;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].map(([playerId, count]) => ({ playerId, count })).sort((a, b) => b.count - a.count);
}

export const playerAwards = (playerId: string, games: Game[]): Record<AwardKey, number> =>
  Object.fromEntries(AWARDS.map(({ key }) => [key, games.filter((g) => g.status !== 'cancelled' && g.awards?.[key] === playerId).length])) as Record<AwardKey, number>;
