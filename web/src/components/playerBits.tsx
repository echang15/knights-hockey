import type { Player } from '../../../shared/types';

export const POS_NAME = { F: 'Forward', D: 'Defense', G: 'Goalie' } as const;
/** "D/F" for a defenseman who also plays forward. */
export const posLabel = (p: Pick<Player, 'position' | 'altPosition'>) => p.altPosition && p.altPosition !== p.position ? `${p.position}/${p.altPosition}` : p.position;
/** 185 from "185 lbs"; the text itself if there is no number. */
export const weightNum = (w?: string) => (w ? (/\d+/.exec(w)?.[0] ?? w) : '');

export function CaptainBadge({ p }: { p: Pick<Player, 'captain'> }) {
  return p.captain ? <span className={`cap-badge${p.captain === 'C' ? ' c' : ''}`} title={p.captain === 'C' ? 'Captain' : 'Alternate captain'}>{p.captain}</span> : null;
}

/** Round headshot cut from the top of the player's photo; jersey number if there is none. */
export function Headshot({ p, size = 44 }: { p: Pick<Player, 'photoUrl' | 'number' | 'name'>; size?: number }) {
  return p.photoUrl
    ? <img className="headshot" src={p.photoUrl} alt="" width={size} height={size} loading="lazy" />
    : <span className="headshot ph" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden>{p.number}</span>;
}
