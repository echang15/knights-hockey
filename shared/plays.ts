// Play-by-play: turning logged Knights goals and penalties into per-player stat lines and readable sentences.
import type { Checkin, Game, GoalieLine, Play, Player, StatLine } from './types';

export const INFRACTIONS = ['Boarding', 'Charging', 'Checking from behind', 'Cross-checking', 'Delay of game', 'Elbowing', 'Fighting',
  'High-sticking', 'Holding', 'Hooking', 'Interference', 'Misconduct', 'Roughing', 'Slashing', 'Too many men', 'Tripping',
  'Unsportsmanlike conduct', 'Other'];
export const PENALTY_MINUTES = [2, 4, 5, 10];

/** Everyone a play involves (scorer and assists, or the penalized player and who served). */
export const playersIn = (p: Play): string[] =>
  (p.type === 'goal' ? [p.scorer, p.a1, p.a2] : [p.player, p.servedBy]).filter((x): x is string => !!x);

/**
 * One line per player: those who played, then anyone in a play, then goalies (first appearance wins the order).
 * Goals, assists and PIM come from the plays (PIM goes to the penalized player, not whoever served); goalie SA/GA
 * are copied. Zero counts are left out, so a dressed player with no points is just `{ playerId }` (a game played).
 */
export function linesFromPlays(plays: Play[], played: string[], goalies: GoalieLine[]): StatLine[] {
  const lines = new Map<string, StatLine>();
  const line = (id: string) => { if (!lines.has(id)) lines.set(id, { playerId: id }); return lines.get(id)!; };
  const add = (id: string, k: 'g' | 'a' | 'pim', n: number) => { const l = line(id); l[k] = (l[k] ?? 0) + n; };
  played.forEach(line);
  for (const p of plays) {
    if (p.type === 'goal') { add(p.scorer, 'g', 1); if (p.a1) add(p.a1, 'a', 1); if (p.a2) add(p.a2, 'a', 1); }
    else add(p.player, 'pim', p.minutes);
  }
  for (const g of goalies) {
    const l = line(g.playerId);
    if (g.sa !== undefined) l.sa = g.sa;
    if (g.ga !== undefined) l.ga = g.ga;
  }
  return [...lines.values()];
}

type Named = Pick<Player, 'id' | 'name' | 'number'>;
export const playerLabel = (id: string | undefined, players: Named[]) => {
  const p = players.find((x) => x.id === id);
  return p ? `#${p.number} ${p.name}` : 'Unknown player';
};

/** "Goal by #81 Ryan Harrison (assisted by #10 Dan Meany and #24 Stephen Mulry)" / "#18 Rob Riedel, 2 minutes for roughing (served by #18 Rob Riedel)" */
export function describePlay(p: Play, players: Named[]): string {
  const n = (id?: string) => playerLabel(id, players);
  if (p.type === 'goal') {
    const helpers = [p.a1, p.a2].filter(Boolean).map(n);
    return `Goal by ${n(p.scorer)} (${helpers.length ? `assisted by ${helpers.join(' and ')}` : 'unassisted'})`;
  }
  return `${n(p.player)}, ${p.minutes} minutes for ${p.infraction.toLowerCase()} (served by ${n(p.servedBy ?? p.player)})`;
}

/** Dropdown groups for logging a play: checked in for this game, then every other active player (by number). */
export function playerGroups(players: Player[], game: Game, checkins: Checkin[]): { checkedIn: Player[]; others: Player[] } {
  const inIds = new Set(checkins.filter((c) => c.gameId === game.id && c.status === 'in').map((c) => c.playerId));
  const inPlays = new Set((game.plays ?? []).flatMap(playersIn));
  const pool = players.filter((p) => !p.retired || inPlays.has(p.id)).sort((a, b) => a.number - b.number);
  return { checkedIn: pool.filter((p) => inIds.has(p.id)), others: pool.filter((p) => !inIds.has(p.id)) };
}
