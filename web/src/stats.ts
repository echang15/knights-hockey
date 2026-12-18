import type { Game, Player, SeasonStat } from '../../shared/types';
import { SEASON_START_MONTH } from './config';
import type { Season } from '../../shared/types';
import { calendarSeason, currentSeasonName, seasonFor, seasonOrder } from '../../shared/seasons';

export const finals = (games: Game[]) => games.filter((g) => g.status === 'final' && g.ourScore != null && g.theirScore != null);

export function record(games: Game[]) {
  let w = 0, l = 0, otl = 0, gf = 0, ga = 0;
  for (const g of finals(games)) {
    gf += g.ourScore!; ga += g.theirScore!;
    if (g.ourScore! > g.theirScore!) w++;
    else if (g.decision && g.decision !== 'REG') otl++;
    else l++;
  }
  const gp = w + l + otl;
  return { gp, w, l, otl, gf, ga, pts: w * 2 + otl, pct: gp ? (w * 2 + otl) / (gp * 2) : 0 };
}

export interface Skater { player: Player; gp: number; g: number; a: number; pts: number; pim: number; sog: number; shPct: number; ppg: number; shg: number; gwg: number; gtg: number; soAtt: number; soG: number }
export interface Goalie { player: Player; gp: number; sa: number; ga: number; sv: number; svPct: number; gaa: number; w: number; l: number; otl: number; so: number; soSA: number; soGA: number }

/** Totals from per-game box scores plus any imported season totals (legacy seasons). */
export function playerStats(players: Player[], games: Game[], legacy: SeasonStat[] = []) {
  const skaters: Skater[] = [], goalies: Goalie[] = [];
  for (const p of players) {
    let gp = 0, g = 0, a = 0, pim = 0, sog = 0, sa = 0, ga = 0;
    const x = { ppg: 0, shg: 0, gwg: 0, gtg: 0, soAtt: 0, soG: 0, w: 0, l: 0, otl: 0, so: 0, soSA: 0, soGA: 0 };
    for (const game of finals(games)) {
      const l = game.lines?.find((x) => x.playerId === p.id);
      if (!l) continue;
      gp++; g += l.g ?? 0; a += l.a ?? 0; pim += l.pim ?? 0; sog += l.sog ?? 0; sa += l.sa ?? 0; ga += l.ga ?? 0;
      for (const k of Object.keys(x) as (keyof typeof x)[]) x[k] += l[k] ?? 0;
    }
    for (const l of legacy) {
      if (l.playerId !== p.id) continue;
      gp += l.gp; g += l.g ?? 0; a += l.a ?? 0; pim += l.pim ?? 0; sog += l.sog ?? 0; sa += l.sa ?? 0; ga += l.ga ?? 0;
    }
    if (p.position === 'G') goalies.push({ player: p, gp, sa, ga, sv: sa - ga, svPct: sa ? (sa - ga) / sa : 0, gaa: gp ? ga / gp : 0, w: x.w, l: x.l, otl: x.otl, so: x.so, soSA: x.soSA, soGA: x.soGA });
    else skaters.push({ player: p, gp, g, a, pts: g + a, pim, sog, shPct: sog ? g / sog : 0, ppg: x.ppg, shg: x.shg, gwg: x.gwg, gtg: x.gtg, soAtt: x.soAtt, soG: x.soG });
  }
  return { skaters, goalies };
}

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  new Date(iso).toLocaleDateString('en-US', opts);
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const pct = (n: number) => (n ? n.toFixed(3).replace(/^0/, '') : '.000');
export const resultOf = (g: Game) => {
  if (g.status !== 'final') return null;
  const win = g.ourScore! > g.theirScore!;
  return { win, label: win ? 'W' : g.decision && g.decision !== 'REG' ? 'OTL' : 'L', suffix: g.decision && g.decision !== 'REG' ? ` (${g.decision})` : '' };
};

/** Who is in / out / hasn't answered for a game, among active roster players, ordered F, D, G then jersey number. */
export function lineupFor(players: Player[], checkins: import('../../shared/types').Checkin[], gameId: string) {
  const status = new Map(checkins.filter((c) => c.gameId === gameId).map((c) => [c.playerId, c.status]));
  const order = { F: 0, D: 1, G: 2 } as const;
  const roster = players.filter((p) => !p.retired).sort((a, b) => order[a.position] - order[b.position] || a.number - b.number);
  return { in: roster.filter((p) => status.get(p.id) === 'in'), out: roster.filter((p) => status.get(p.id) === 'out'), pending: roster.filter((p) => !status.has(p.id)), status };
}

export const rsvpFor = (checkins: import('../../shared/types').Checkin[], gameId: string) => {
  const mine = checkins.filter((c) => c.gameId === gameId).sort((a, b) => a.at.localeCompare(b.at));
  return { ins: mine.filter((c) => c.status === 'in'), outs: mine.filter((c) => c.status === 'out') };
};

/** Competition ranking (ties share a rank), highest value first. */
export function ranked<T>(rows: T[], value: (r: T) => number, tiebreak: (a: T, b: T) => number = () => 0): (T & { rank: number; tied: boolean })[] {
  const sorted = [...rows].sort((a, b) => value(b) - value(a) || tiebreak(a, b));
  return sorted.map((r) => ({ ...r, rank: sorted.findIndex((x) => value(x) === value(r)) + 1, tied: sorted.filter((x) => value(x) === value(r)).length > 1 }));
}

/** Per-game log for one player, newest first. */
export function gameLog(playerId: string, games: Game[]) {
  return finals(games)
    .map((g) => ({ game: g, line: g.lines?.find((l) => l.playerId === playerId) }))
    .filter((x) => x.line)
    .reverse();
}

// ---------------------------------------------------------------- seasons
/** The season a game date falls in: its named season (Admin → seasons), else the calendar label, e.g. "2026-27". */
export function seasonOf(iso: string, seasons: Season[] = []): string {
  return seasons.length ? seasonFor(iso, seasons) : calendarSeason(iso, SEASON_START_MONTH);
}

/** Tidy the ways people write a season: "2019-2020", "2019/20", "2019–20", "19-20" -> "2019-20". Anything else is kept as typed. */
export function normalizeSeason(raw: string): string {
  const t = raw.trim();
  const m = /^(\d{2}|\d{4})\s*[-/–—]\s*(\d{2}|\d{4})$/.exec(t);
  if (!m) return t;
  const a = m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1]);
  return `${a}-${m[2].slice(-2)}`;
}

/** The season the site is "in": the latest named season that has started; before any, the newest game's calendar season. */
export const currentSeason = (games: Game[], seasons: Season[] = [], today = new Date().toISOString().slice(0, 10)) =>
  currentSeasonName(seasons, today, games);

/** Every season with results (from games or imports), newest first. */
export function seasonsOf(games: Game[], legacy: SeasonStat[], seasons: Season[] = []): string[] {
  // finished games' seasons, plus any named season with games on its schedule (a season just started still shows)
  const set = new Set([...finals(games).map((g) => seasonOf(g.date, seasons)), ...games.filter((g) => seasons.length && seasons.some((s) => s.name === seasonOf(g.date, seasons))).map((g) => seasonOf(g.date, seasons)), ...legacy.map((l) => l.season)]);
  return seasonOrder([...set], seasons);
}

export const gamesIn = (games: Game[], season: string, seasons: Season[] = []) => games.filter((g) => seasonOf(g.date, seasons) === season);

/** One player's per-season totals (box scores and imports combined), oldest first. */
export function seasonBySeason(player: Player, games: Game[], legacy: SeasonStat[], seasons: Season[] = []) {
  return [...seasonsOf(games, legacy, seasons)].reverse().map((season) => {
    const { skaters, goalies } = playerStats([player], gamesIn(games, season, seasons), legacy.filter((l) => l.season === season));
    return { season, skater: skaters[0], goalie: goalies[0] };
  }).filter((r) => (r.skater ?? r.goalie)!.gp > 0);
}

/** Years with the team and headline career numbers for a player card (Alumni and Hall of Fame pages). */
export function careerSummary(p: Player, games: Game[], legacy: SeasonStat[]) {
  const seasons = seasonBySeason(p, games, legacy).map((s) => s.season);
  const span = seasons.length ? (seasons.length === 1 ? seasons[0] : `${seasons[0]} – ${seasons.at(-1)}`) : null;
  const { skaters, goalies } = playerStats([p], games, legacy);
  const s = skaters[0], g = goalies[0];
  const line: [string, string | number][] = p.position === 'G'
    ? g && g.gp ? [['GP', g.gp], ['SV%', g.sa ? pct(g.svPct) : '–'], ['GAA', g.gaa.toFixed(2)]] : []
    : s && s.gp ? [['GP', s.gp], ['G', s.g], ['A', s.a], ['PTS', s.pts]] : [];
  return { seasons, span, line };
}

/** Group players by a free-text year ("2019-20", "2025"), newest first; players with no year come last under "". */
export function byClass(players: Player[], year: (p: Player) => string | undefined): [string, Player[]][] {
  const m = new Map<string, Player[]>();
  for (const p of players) m.set(year(p) || '', [...(m.get(year(p) || '') ?? []), p]);
  return [...m.entries()].sort(([a], [b]) => (!a ? 1 : !b ? -1 : b.localeCompare(a))).map(([k, ps]) => [k, ps.sort((x, y) => x.name.localeCompare(y.name))]);
}
