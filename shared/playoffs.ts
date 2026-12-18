// Playoff games: marked in Admin → games. While one is still to be played, the home page runs the playoff hype video.
import type { Game } from './types';

/** True while any non-cancelled playoff game is scheduled for today or later (local ISO dates compare as text). */
export const playoffTime = (games: Game[], nowIso: string): boolean =>
  games.some((g) => g.playoff && g.status === 'scheduled' && g.date.slice(0, 10) >= nowIso.slice(0, 10));
