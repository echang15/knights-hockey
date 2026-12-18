/** Opponents have no logo on file, so they get a monogram disc (e.g. "Bay City Storm" -> "BCS"). */
export const initials = (name: string) =>
  name.split(/\s+/).filter((w) => w && !/^(the|of|sample)$/i.test(w)).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || name.slice(0, 2).toUpperCase();

export function OppBadge({ name, size = 72 }: { name: string; size?: number }) {
  return <span className="opp-badge" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>{initials(name)}</span>;
}
