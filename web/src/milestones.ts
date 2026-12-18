// Milestone watch: active players closing in on the next points club (the Honors page's "N Club" sections).
import type { Game, HonorSection, Player, SeasonStat } from '../../shared/types';
import { clubNumber } from '../../shared/honors';
import { playerStats } from './stats';

export const WATCH_WITHIN = 25; // show a player once they're this close (career points)

/** The smallest club above `points` (clubs are the Honors sections titled "… N Club"). */
export function nextClub(points: number, honors: HonorSection[]): number | undefined {
  const clubs = honors.filter((s) => s.style === 'clubs').map((s) => Number((clubNumber(s.title) ?? '').replace(/,/g, ''))).filter((n) => n > 0);
  return clubs.filter((n) => n > points).sort((a, b) => a - b)[0];
}

export interface Milestone { player: Player; points: number; club: number; toGo: number }

/**
 * Active players within WATCH_WITHIN career points (goals + assists, every season) of their next club, closest first.
 * Empty until older seasons are imported (Admin → history): without them career totals are far too low to mean anything.
 */
export function milestoneWatch(players: Player[], games: Game[], legacy: SeasonStat[], honors: HonorSection[]): Milestone[] {
  if (!legacy.length) return [];
  const { skaters, goalies } = playerStats(players.filter((p) => !p.retired), games, legacy);
  return [...skaters.map((s) => ({ player: s.player, points: s.pts })), ...goalies.map((g) => ({ player: g.player, points: 0 }))]
    .map(({ player, points }) => { const club = nextClub(points, honors); return club ? { player, points, club, toGo: club - points } : null; })
    .filter((m): m is Milestone => !!m && m.toGo <= WATCH_WITHIN)
    .sort((a, b) => a.toGo - b.toGo);
}
