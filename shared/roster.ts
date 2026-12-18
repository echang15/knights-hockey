import type { Player, Position } from './types';

/** One row of an imported roster: everything about a player except their id. */
export type RosterEntry = Pick<Player, 'number' | 'name' | 'position' | 'altPosition' | 'shoots' | 'height' | 'weight' | 'hometown' | 'captain' | 'photoUrl'>;

/** "Burg, Elliot" -> "Elliot Burg"; anything else is returned trimmed. */
export const firstLast = (n: string) => { const m = /^([^,]+),\s*(.+)$/.exec(n.trim()); return m ? `${m[2]} ${m[1]}` : n.trim(); };
/** For matching names across sources: lowercase letters only. */
export const nameKey = (n: string) => firstLast(n).toLowerCase().replace(/[^a-z]/g, '');

export const row = (number: number, name: string, pos: string, height = '', weight = '', shoots = '', hometown = '', captain = '', photo = ''): RosterEntry => {
  const [p, alt] = pos.split('·') as Position[];
  return {
    number, name: firstLast(name), position: p, altPosition: alt || undefined,
    height: height || undefined, weight: weight || undefined, shoots: (shoots || undefined) as Player['shoots'], hometown: hometown || undefined,
    captain: (captain || undefined) as Player['captain'], photoUrl: photo ? `/roster/${photo}.jpg` : undefined,
  };
};

/** Knights Winter 2026/2027 roster, transcribed from the old team site. Photos are in web/public/roster/. */
export const ROSTER_LABEL = 'Winter 2026/2027';
export const CURRENT_ROSTER: RosterEntry[] = [
  row(2, 'Burg, Elliot', 'F', `5'9"`, '160 lbs', '', 'Los Angeles, CA', '', '2-burg'),
  row(4, 'Woods, Bert', 'F', `5'10"`, '185 lbs', 'L', 'Manassas, VA', 'A', '4-woods'),
  row(10, 'Meany, Dan', 'F'),
  row(12, 'Bell, Jeff', 'F', `6'3"`, '215 lbs', 'R', 'Baltimore, MD', 'C', '12-bell'),
  row(13, 'Hall, Tom', 'F·D', `6'1"`, '190 lbs', 'L', 'Washington Crossing, PA', '', '13-hall'),
  row(18, 'Riedel, Rob', 'D', `6'3"`, '233 lbs', 'R', 'Levittown, PA', 'A', '18-riedel'),
  row(19, 'Rauso, Shane', 'F', `6'0"`, '185 lbs', 'R', 'Wilmington, DE', '', '19-rauso'),
  row(21, 'Morley, Glenn', 'D', `5'10"`, '200 lbs', 'L', 'Syracuse, NY', '', '21-morley'),
  row(24, 'Mulry, Stephen', 'D·F', `5'11"`, '165 lbs', 'R', 'Gambrills, MD', '', '24-mulry'),
  row(29, 'Wickwire, Nick', 'G', `5'11"`, '158 lbs', '', 'Wilmington, DE', '', '29-wickwire'),
  row(33, 'Stockley, Don', 'D', `6'1"`, '220 lbs', '', 'Twillingate, Newfoundland', '', '33-stockley'),
  row(41, 'Lillico, Kale', 'F', '', '', '', '', '', '41-lillico'),
  row(44, 'Purfield, Frank', 'D', `5'9"`, '175 lbs', 'R', 'Collingdale, PA', '', '44-purfield'),
  row(55, 'Schofield, Eamon', 'D·F', `6'2"`, '185 lbs', 'R', 'Hockessin, DE', '', '55-schofield'),
  row(74, 'Onorato, Stefan', 'D·F', `6'0"`, '200 lbs', 'R', 'Garnett Valley, PA', '', '74-onorato'),
  row(81, 'Harrison, Ryan', 'F', `6'1"`, '225 lbs', 'R', 'Cincinnati, OH', 'A', '81-harrison'),
  row(89, 'Lagundo, Tim', 'F', `5'9"`, '170 lbs', 'L', 'Mayo, MD', '', '89-lagundo'),
];

/** Active players, then retired, each group keeping the order it came in (jersey number from the API loader). */
export const activeFirst = <T extends Pick<Player, 'retired'>>(players: T[]): T[] =>
  [...players.filter((p) => !p.retired), ...players.filter((p) => p.retired)];
