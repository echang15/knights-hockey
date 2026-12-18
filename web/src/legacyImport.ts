// Parse a legacy-stats spreadsheet (CSV, or rows pasted straight from Excel / Google Sheets) into an import plan.
// Pure functions, no React: easy to test.
import type { Game, ImportBatch, Player, Season, SeasonStat } from '../../shared/types';
import { normalizeSeason, seasonOf, finals } from './stats';

type Key = 'season' | 'name' | 'first' | 'last' | 'number' | 'position' | 'gp' | 'g' | 'a' | 'pts' | 'pim' | 'sog' | 'sa' | 'ga' | 'sv' | 'retiredYear' | 'active' | 'shoots' | 'hometown';

const ALIASES: Record<string, Key> = {
  season: 'season', year: 'season', yr: 'season',
  name: 'name', player: 'name', playername: 'name', fullname: 'name',
  first: 'first', firstname: 'first', last: 'last', lastname: 'last', surname: 'last',
  '#': 'number', no: 'number', num: 'number', number: 'number', jersey: 'number', 'jersey#': 'number', jerseynumber: 'number', 'no#': 'number',
  pos: 'position', position: 'position',
  gp: 'gp', games: 'gp', gamesplayed: 'gp',
  g: 'g', goals: 'g',
  a: 'a', assists: 'a', ast: 'a',
  pts: 'pts', points: 'pts', p: 'pts', tp: 'pts',
  pim: 'pim', penaltyminutes: 'pim', pims: 'pim',
  sog: 'sog', shots: 'sog', s: 'sog', shotsongoal: 'sog',
  sa: 'sa', shotsagainst: 'sa',
  ga: 'ga', goalsagainst: 'ga',
  sv: 'sv', saves: 'sv',
  retiredyear: 'retiredYear', retired: 'retiredYear', lastseason: 'retiredYear', alumyear: 'retiredYear', gradyear: 'retiredYear', class: 'retiredYear',
  active: 'active', current: 'active',
  shoots: 'shoots', hand: 'shoots', handedness: 'shoots',
  hometown: 'hometown', town: 'hometown',
};
const STAT_KEYS = ['gp', 'g', 'a', 'pim', 'sog', 'sa', 'ga'] as const;

/** RFC-4180-ish: quoted fields, doubled quotes, newlines inside quotes. Delimiter: tab if the header has one, else ; if it has more of those than commas, else comma. */
export function parseDelimited(text: string): string[][] {
  const head = text.split(/\r?\n/, 1)[0] ?? '';
  const d = head.includes('\t') ? '\t' : (head.split(';').length > head.split(',').length ? ';' : ',');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x !== ''));
}

const headerKey = (h: string) => ALIASES[h.toLowerCase().replace(/[^a-z0-9#]/g, '')];
/** "Smith, John" -> "John Smith"; case, spacing and punctuation don't matter. */
export const nameKey = (n: string) => {
  const m = /^([^,]+),\s*(.+)$/.exec(n.trim());
  return (m ? `${m[2]} ${m[1]}` : n).toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
};
const displayName = (n: string) => { const m = /^([^,]+),\s*(.+)$/.exec(n.trim()); return (m ? `${m[2]} ${m[1]}` : n.trim()).replace(/\s+/g, ' '); };

function position(raw: string): Player['position'] | null {
  const t = raw.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (!t) return null;
  if (['G', 'GK', 'GOALIE', 'GOALTENDER', 'GOALKEEPER', 'NET'].includes(t)) return 'G';
  if (['D', 'LD', 'RD', 'DEF', 'DEFENSE', 'DEFENCE', 'DEFENSEMAN', 'DEFENCEMAN', 'DMAN'].includes(t)) return 'D';
  if (['F', 'C', 'LW', 'RW', 'W', 'FWD', 'FORWARD', 'CENTER', 'CENTRE', 'WING', 'WINGER', 'LEFTWING', 'RIGHTWING'].includes(t)) return 'F';
  return null;
}

export interface PlanRow {
  line: number; // spreadsheet row number (header = 1)
  name: string; playerId?: string; isNew: boolean; number?: number; position?: Player['position'];
  season?: string; stat?: SeasonStat; replaces: boolean;
  errors: string[]; warnings: string[];
}
export interface Plan { rows: PlanRow[]; batch: ImportBatch; newPlayers: Player[]; errors: number; ignoredColumns: string[]; notes: string[] }

/** Turns spreadsheet text into a validated plan. Nothing is written until the admin confirms. */
export function buildPlan(text: string, players: Player[], games: Game[], existing: SeasonStat[], newId: (prefix: string) => string, seasons: Season[] = []): Plan {
  const grid = parseDelimited(text);
  const notes: string[] = [];
  if (grid.length < 2) return { rows: [], batch: { players: [], seasonStats: [] }, newPlayers: [], errors: 0, ignoredColumns: [], notes: ['Paste a header row plus at least one data row.'] };
  const [header, ...data] = grid;
  const cols = header.map(headerKey);
  const ignoredColumns = header.filter((h, i) => !cols[i] && h);
  const has = (k: Key) => cols.includes(k);
  if (!has('name') && !(has('first') && has('last'))) notes.push('No "Name" column found (or "First" + "Last").');

  const byName = new Map<string, Player[]>();
  for (const p of players) byName.set(nameKey(p.name), [...(byName.get(nameKey(p.name)) ?? []), p]);
  const created = new Map<string, Player>(); // nameKey -> new player
  const seen = new Set<string>(); // stat ids within this file
  const existingIds = new Set(existing.map((s) => s.id));
  const gameSeasons = new Set(finals(games).map((g) => seasonOf(g.date, seasons)));
  const overlap = new Set<string>();
  const rows: PlanRow[] = [];
  const latest = new Map<string, string>(); // nameKey -> newest season seen, for retiredYear

  data.forEach((cells, i) => {
    const v = (k: Key) => { const j = cols.indexOf(k); return j < 0 ? '' : (cells[j] ?? '').trim(); };
    const errors: string[] = [], warnings: string[] = [];
    const rawName = v('name') || [v('first'), v('last')].filter(Boolean).join(' ');
    const name = displayName(rawName);
    const nk = nameKey(rawName);
    const r: PlanRow = { line: i + 2, name, isNew: false, replaces: false, errors, warnings };
    rows.push(r);
    if (!nk) { errors.push('missing player name'); return; }

    const numRaw = v('number').replace(/^#/, '');
    const number = numRaw === '' ? undefined : Number(numRaw);
    if (number !== undefined && (!Number.isInteger(number) || number < 0 || number > 999)) errors.push(`jersey number "${numRaw}" isn't a whole number`);
    const stat = (k: (typeof STAT_KEYS)[number] | 'sv' | 'pts') => {
      const raw = v(k).replace(/^[-–—]$/, '');
      if (raw === '') return undefined;
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0) { errors.push(`${k.toUpperCase()} "${raw}" isn't a whole number`); return undefined; }
      return n;
    };
    const nums = { gp: stat('gp'), g: stat('g'), a: stat('a'), pim: stat('pim'), sog: stat('sog'), sa: stat('sa'), ga: stat('ga') };
    const sv = stat('sv'), pts = stat('pts');
    if (nums.sa === undefined && sv !== undefined) nums.sa = sv + (nums.ga ?? 0);
    const anyStat = Object.values(nums).some((x) => x !== undefined);

    // ---- who is it?
    const matches = byName.get(nk) ?? [];
    let pos = position(v('position'));
    if (v('position') && !pos) errors.push(`position "${v('position')}" should be F, D or G`);
    let player: Player | undefined;
    if (matches.length === 1) player = matches[0];
    else if (matches.length > 1) {
      const byNum = matches.filter((p) => p.number === number), byPos = matches.filter((p) => p.position === pos);
      player = byNum.length === 1 ? byNum[0] : byPos.length === 1 ? byPos[0] : undefined;
      if (!player) errors.push(`${matches.length} players are named ${name}; add a # column to pick one`);
    }
    if (!player) {
      player = created.get(nk);
      if (!player && !errors.length) {
        if (!pos) {
          const looksLikeGoalie = (nums.sa !== undefined || nums.ga !== undefined) && nums.g === undefined && nums.a === undefined;
          pos = looksLikeGoalie ? 'G' : 'F';
          warnings.push(`no position given; assuming ${pos === 'G' ? 'goalie' : 'forward'}`);
        }
        const activeRaw = v('active').toLowerCase();
        const active = ['y', 'yes', 'true', '1', 'x', 'active'].includes(activeRaw);
        const shoots = v('shoots').toUpperCase().slice(0, 1);
        player = {
          id: newId('p'), name, number: number ?? 0, position: pos, retired: active ? undefined : true,
          retiredYear: v('retiredYear') || undefined, shoots: shoots === 'L' || shoots === 'R' ? shoots : undefined, hometown: v('hometown') || undefined,
        };
        if (number === undefined) warnings.push('no jersey number; will show as #0 (edit later in Players)');
        created.set(nk, player);
      }
      r.isNew = !!player && !players.includes(player);
    }
    if (!player) return;
    r.playerId = player.id; r.number = player.number; r.position = player.position;

    // ---- the season line (optional: a row with no stats just adds the player)
    const seasonRaw = v('season');
    if (!anyStat) { if (seasonRaw && r.isNew) latest.set(nk, [latest.get(nk) ?? '', normalizeSeason(seasonRaw)].sort().at(-1)!); return; }
    if (!seasonRaw) { errors.push('stats but no season'); return; }
    const season = normalizeSeason(seasonRaw);
    if (!/^[A-Za-z0-9 _-]{1,20}$/.test(season)) { errors.push(`season "${seasonRaw}" should look like 2019-20`); return; }
    r.season = season;
    if (nums.gp === undefined) { errors.push('GP (games played) is missing'); return; }
    if (pts !== undefined && nums.g !== undefined && nums.a !== undefined && pts !== nums.g + nums.a) warnings.push(`PTS ${pts} ≠ G+A ${nums.g + nums.a}; points are recalculated as G+A`);
    if (nums.ga !== undefined && nums.sa !== undefined && nums.ga > nums.sa) errors.push('GA is more than shots against');
    const s: SeasonStat = { id: `${season.replace(/[^A-Za-z0-9_-]/g, '_')}__${player.id}`, season, playerId: player.id, gp: nums.gp };
    for (const k of STAT_KEYS) if (nums[k] !== undefined) s[k] = nums[k];
    if (seen.has(s.id)) errors.push(`${name} already has a ${season} row above`);
    seen.add(s.id);
    r.replaces = existingIds.has(s.id);
    if (r.replaces) warnings.push(`replaces the ${season} totals already imported`);
    if (gameSeasons.has(season)) overlap.add(season);
    if (r.isNew) latest.set(nk, [latest.get(nk) ?? '', season].sort().at(-1)!);
    r.stat = s;
  });

  for (const [nk, p] of created) if (!p.retiredYear && p.retired && latest.get(nk)) p.retiredYear = latest.get(nk);
  if (overlap.size) notes.push(`${[...overlap].join(', ')} already ${overlap.size > 1 ? 'have' : 'has'} game-by-game box scores on the site. Imported totals are added on top of them, so only import what those games don't already cover.`);
  const errors = rows.reduce((n, r) => n + r.errors.length, 0);
  const newPlayers = [...created.values()];
  return { rows, newPlayers, errors, ignoredColumns, notes, batch: { players: newPlayers, seasonStats: rows.flatMap((r) => (r.stat && !r.errors.length ? [r.stat] : [])) } };
}

export const TEMPLATE = `Season,Name,#,Pos,GP,G,A,PIM,SOG,SA,GA
2019-20,Jane Example,12,F,18,9,7,4,41,,
2019-20,Sam Example,30,G,15,,,,,402,38
2020-21,Jane Example,12,F,16,11,8,2,45,,
`;
