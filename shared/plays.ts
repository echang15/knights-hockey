// Play-by-play: turning logged Knights goals and penalties into per-player stat lines and readable sentences.
import type { Checkin, Game, GoalieLine, Period, Play, Player, SkaterLine, StatLine } from './types';

export const INFRACTIONS = ['Boarding', 'Charging', 'Checking from behind', 'Cross-checking', 'Delay of game', 'Elbowing', 'Fighting',
  'High-sticking', 'Holding', 'Hooking', 'Interference', 'Misconduct', 'Roughing', 'Slashing', 'Too many men', 'Tripping',
  'Unsportsmanlike conduct', 'Other'];
export const PENALTY_MINUTES = [2, 4, 5, 10];
export const PERIODS: Period[] = ['1', '2', '3', 'OT'];
export const periodLabel = (p?: string) => ({ '1': '1st', '2': '2nd', '3': '3rd', OT: 'OT' } as Record<string, string>)[p ?? ''] ?? 'Period not recorded';

/** A goal's type tags, in display order. */
export const goalTags = (p: Play): string[] => p.type !== 'goal' ? [] :
  ([['PS', p.ps], ['PPG', p.ppg], ['SHG', p.shg], ['GWG', p.gwg], ['GTG', p.gtg]] as const).filter(([, on]) => on).map(([t]) => t);

/** Only one game-winner: clear the flag on every goal but `keepId`. */
export const withSingleGwg = (plays: Play[], keepId: string): Play[] =>
  plays.map((p) => (p.type === 'goal' && p.gwg && p.id !== keepId ? { ...p, gwg: undefined } : p));

/** Swap in an edited play (same id), keeping its place in the log; a game-winner edit clears the flag elsewhere. */
export const replacePlay = (plays: Play[], edited: Play): Play[] => {
  const next = plays.map((p) => (p.id === edited.id ? edited : p));
  return edited.type === 'goal' && edited.gwg ? withSingleGwg(next, edited.id) : next;
};

export interface GameResult { our: number; their: number; decision?: 'REG' | 'OT' | 'SO' }

/** Everyone a play involves (scorer and assists, or the penalized player and who served). */
export const playersIn = (p: Play): string[] =>
  (p.type === 'goal' ? [p.scorer, p.a1, p.a2] : p.type === 'psmiss' ? [p.shooter] : p.type === 'oppgoal' ? [] : [p.player, p.servedBy]).filter((x): x is string => !!x);

/**
 * One line per player: those who played, then anyone in a play, then goalies (first appearance wins the order).
 * Goals, assists and PIM come from the plays (PIM goes to the penalized player, not whoever served); goalie SA/GA
 * are copied. Zero counts are left out, so a dressed player with no points is just `{ playerId }` (a game played).
 */
export function linesFromPlays(plays: Play[], played: string[], goalies: GoalieLine[], skaters: SkaterLine[] = [], result?: GameResult): StatLine[] {
  const lines = new Map<string, StatLine>();
  const line = (id: string) => { if (!lines.has(id)) lines.set(id, { playerId: id }); return lines.get(id)!; };
  type Count = 'g' | 'a' | 'pim' | 'ppg' | 'shg' | 'gwg' | 'gtg';
  const add = (id: string, k: Count, n = 1) => { const l = line(id); l[k] = (l[k] ?? 0) + n; };
  const shootout = result?.decision === 'SO'; // shootout numbers only count when the game went to one
  const set = (l: StatLine, k: keyof Omit<StatLine, 'playerId'>, v: number | undefined) => { if (v !== undefined) l[k] = v; };
  played.forEach(line);
  for (const p of plays) {
    if (p.type === 'goal') {
      add(p.scorer, 'g'); if (p.a1) add(p.a1, 'a'); if (p.a2) add(p.a2, 'a');
      if (p.ppg) add(p.scorer, 'ppg'); if (p.shg) add(p.scorer, 'shg'); if (p.gwg) add(p.scorer, 'gwg'); if (p.gtg) add(p.scorer, 'gtg');
    } else if (p.type === 'penalty') add(p.player, 'pim', p.minutes);
  }
  for (const s of skaters) {
    const l = line(s.playerId);
    set(l, 'sog', s.sog);
    if (shootout) { set(l, 'soAtt', s.soAtt); set(l, 'soG', s.soG); }
  }
  for (const g of goalies) {
    const l = line(g.playerId);
    set(l, 'sa', g.sa); set(l, 'ga', g.ga);
    if (shootout) { set(l, 'soSA', g.soSA); set(l, 'soGA', g.soGA); }
    if (result && g.decision) {
      if (result.our > result.their) l.w = 1;
      else if (result.decision === 'OT' || result.decision === 'SO') l.otl = 1;
      else l.l = 1;
      if (result.their === 0 && g.shutout !== false) l.so = 1;
    }
  }
  // drop zero counts so a dressed player with nothing is just { playerId }
  for (const l of lines.values()) for (const k of Object.keys(l) as (keyof StatLine)[]) if (k !== 'playerId' && l[k] === 0) delete l[k];
  return [...lines.values()];
}

type Named = Pick<Player, 'id' | 'name' | 'number'>;
export const playerLabel = (id: string | undefined, players: Named[]) => {
  const p = players.find((x) => x.id === id);
  return p ? `#${p.number} ${p.name}` : 'Unknown player';
};

/** "Goal by #81 Ryan Harrison (assisted by #10 Dan Meany and #24 Stephen Mulry)" / "#18 Rob Riedel, 2 minutes for roughing (served by #18 Rob Riedel)" */
export function describePlay(p: Play, players: Named[]): string {
  const n = (id?: string) => playerLabel(id, players);
  if (p.type === 'oppgoal') return 'Opponent goal';
  if (p.type === 'psmiss') return `Penalty shot by ${n(p.shooter)} (no goal)`;
  if (p.type === 'goal' && p.ps) return `Penalty-shot goal by ${n(p.scorer)}`;
  if (p.type === 'goal') {
    const helpers = [p.a1, p.a2].filter(Boolean).map(n);
    return `Goal by ${n(p.scorer)} (${helpers.length ? `assisted by ${helpers.join(' and ')}` : 'unassisted'})`;
  }
  return `${n(p.player)}, ${p.minutes} minutes for ${p.infraction.toLowerCase()} (served by ${n(p.servedBy ?? p.player)})`;
}

/** Dropdown groups for logging a play: checked in for this game, then every other active player (by number). */
export function playerGroups(players: Player[], game: Game, checkins: Checkin[]): { checkedIn: Player[]; others: Player[] } {
  const inIds = new Set(checkins.filter((c) => c.gameId === game.id && c.status === 'in').map((c) => c.playerId));
  const inPlays = new Set((game.plays ?? []).flatMap(playersIn));
  const pool = players.filter((p) => !p.retired || inPlays.has(p.id)).sort((a, b) => a.number - b.number);
  return { checkedIn: pool.filter((p) => inIds.has(p.id)), others: pool.filter((p) => !inIds.has(p.id)) };
}

export interface BoxRow { team: 'us' | 'them'; cells: (number | null)[]; total: number; shots: number | null }
export interface BoxScore { cols: string[]; rows: [BoxRow, BoxRow] }

/**
 * The TV-style box score for a final game: goals by period (1st, 2nd, 3rd, OT when it went there, SO for a shootout),
 * the final, and shots. A team's period cells only show when its logged goals add up to its score (otherwise null, a
 * dash), so a half-logged game never shows a wrong number. Shots: Knights from skater SOG, opponent from goalie SA.
 */
export function boxScore(g: Game): BoxScore | null {
  if (g.status !== 'final' || g.ourScore == null || g.theirScore == null) return null;
  const plays = g.plays ?? [];
  const so = g.decision === 'SO';
  const periods = PERIODS.filter((per) => per !== 'OT' || so || g.decision === 'OT' || plays.some((p) => p.period === 'OT'));
  const cols = [...periods.map(periodLabel), ...(so ? ['SO'] : [])];
  const row = (team: 'us' | 'them', total: number, shots: number | null): BoxRow => {
    const kind = team === 'us' ? 'goal' : 'oppgoal';
    const byPeriod = periods.map((per) => plays.filter((p) => p.type === kind && p.period === per).length);
    const soGoal = so ? (team === 'us' ? Number(g.ourScore! > g.theirScore!) : Number(g.theirScore! > g.ourScore!)) : 0;
    const known = byPeriod.reduce((n, x) => n + x, 0) + soGoal === total;
    return { team, cells: [...(known ? byPeriod : byPeriod.map(() => null)), ...(so ? [known ? soGoal : null] : [])], total, shots };
  };
  const sum = (xs: (number | undefined)[]) => (xs.some((x) => x != null) ? xs.reduce<number>((n, x) => n + (x ?? 0), 0) : null);
  return { cols, rows: [row('us', g.ourScore, sum((g.skaters ?? []).map((x) => x.sog))), row('them', g.theirScore, sum((g.goalies ?? []).map((x) => x.sa)))] };
}

/** The team numbers under the scoreboard. `shotsAgainst` is undefined when no goalie shots were entered. */
export function teamStats(g: Game) {
  const plays = g.plays ?? [];
  const goals = plays.filter((p): p is Extract<Play, { type: 'goal' }> => p.type === 'goal');
  const sa = (g.goalies ?? []).filter((x) => x.sa != null);
  return {
    ppg: goals.filter((p) => p.ppg).length,
    shg: goals.filter((p) => p.shg).length,
    pim: plays.reduce((n, p) => n + (p.type === 'penalty' ? p.minutes : 0), 0),
    shotsAgainst: sa.length ? sa.reduce((n, x) => n + (x.sa ?? 0), 0) : undefined,
    penaltyShots: plays.filter((p) => p.type === 'psmiss' || (p.type === 'goal' && p.ps)).length,
  };
}

/** The games either side of `id` by date, skipping cancelled ones. */
export function neighbours(games: Game[], id: string): { prev?: Game; next?: Game } {
  const list = games.filter((g) => g.status !== 'cancelled' || g.id === id).sort((a, b) => a.date.localeCompare(b.date));
  const i = list.findIndex((g) => g.id === id);
  return i < 0 ? {} : { prev: list[i - 1], next: list[i + 1] };
}
