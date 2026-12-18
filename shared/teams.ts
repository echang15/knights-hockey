import type { Game, Team } from './types';

const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Who a game is against: its team (by id, else by name) for the current name and logo, else the game's own text. */
export function opponentOf(g: Game, teams: Team[]): { name: string; logoUrl?: string; teamId?: string } {
  const t = (g.opponentId && teams.find((x) => x.id === g.opponentId)) || teams.find((x) => key(x.name) === key(g.opponent));
  return t ? { name: t.name, logoUrl: t.logoUrl, teamId: t.id } : { name: g.opponent };
}

/** Opponent names on the schedule that have no team yet (one per name, as first written), sorted. */
export function teamsFromSchedule(games: Game[], teams: Team[]): string[] {
  const seen = new Map<string, string>();
  for (const g of games) {
    if (opponentOf(g, teams).teamId || !g.opponent.trim()) continue;
    const k = key(g.opponent);
    if (!seen.has(k)) seen.set(k, g.opponent.trim().replace(/\s+/g, ' '));
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** Games that reach this team only by name, with its id added: save them before renaming it, or they'd lose it. */
export function linkByName(games: Game[], teams: Team[], teamId: string): Game[] {
  return games.filter((g) => !g.opponentId && opponentOf(g, teams).teamId === teamId).map((g) => ({ ...g, opponentId: teamId }));
}
