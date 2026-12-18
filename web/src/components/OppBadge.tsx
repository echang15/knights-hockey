import type { Game } from '../../../shared/types';
import { opponentOf } from '../../../shared/teams';
import { useData } from '../DataContext';

/** Opponents without a logo get a monogram disc (e.g. "Bay City Storm" -> "BCS"). */
export const initials = (name: string) =>
  name.split(/\s+/).filter((w) => w && !/^(the|of|sample)$/i.test(w)).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || name.slice(0, 2).toUpperCase();

/** A game's opponent as it should show now: the team's current name and logo (see shared/teams.ts). */
export function useOpponent(g: Game) {
  const { data } = useData();
  return opponentOf(g, data?.teams ?? []);
}

export function OppBadge({ name, logoUrl, size = 72 }: { name: string; logoUrl?: string; size?: number }) {
  if (logoUrl) return <span className="opp-badge logo" style={{ width: size, height: size }} aria-hidden><img src={logoUrl} alt="" /></span>;
  return <span className="opp-badge" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>{initials(name)}</span>;
}
