import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Player } from '../../../shared/types';

/** Turn exact roster-name matches inside honor text into links to that player's page. */
export function linkify(text: string, players: Player[]): ReactNode[] {
  const names = players.map((p) => p.name).filter((n) => n.length >= 5).sort((a, b) => b.length - a.length);
  if (!names.length) return [text];
  const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`\\b(${esc.join('|')})\\b`, 'g');
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const p = players.find((x) => x.name === m[1])!;
    out.push(text.slice(last, m.index), <Link key={m.index} to={`/player/${p.id}`} className="inline">{m[1]}</Link>);
    last = m.index! + m[1].length;
  }
  out.push(text.slice(last));
  return out;
}

