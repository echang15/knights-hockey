import type { Checkin, Game, Player } from './types';

export interface ScoringRow { player: Player; status?: Checkin['status'] }

/**
 * Who to show when entering a game's box score: active players, plus anyone who already has a stat line in it
 * (so saved stats never disappear). Skaters, then goalies; within each, checked in, then no reply, then out; then jersey number.
 */
export function scoringRoster(players: Player[], game: Game, checkins: Checkin[]): ScoringRow[] {
  const status = new Map(checkins.filter((c) => c.gameId === game.id).map((c) => [c.playerId, c.status]));
  const scored = new Set((game.lines ?? []).map((l) => l.playerId));
  const rank = (s?: Checkin['status']) => (s === 'in' ? 0 : s === 'out' ? 2 : 1);
  return players.filter((p) => !p.retired || scored.has(p.id))
    .map((player) => ({ player, status: status.get(player.id) }))
    .sort((a, b) => Number(a.player.position === 'G') - Number(b.player.position === 'G') || rank(a.status) - rank(b.status) || a.player.number - b.player.number);
}
