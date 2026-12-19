// Calendar (.ics) files for scheduled games.
import type { Game } from './types';
import { locationLine } from './venues';

/** Game times are entered as rink time; the rinks are in Delaware. */
export const RINK_TZ = 'America/New_York';
const GAME_MINUTES = 60;
const SITE = 'https://deknightshockey.com';

/** "2026-11-18T21:05" in the rink's time zone, as a real instant. */
export function zonedToUtc(local: string, tz = RINK_TZ): Date {
  const [d, t = '00:00'] = local.split('T');
  const [y, mo, da] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number);
  const asUtc = Date.UTC(y, mo - 1, da, h, mi);
  const offset = (at: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(at)).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
  };
  // the offset at the guessed instant, re-checked once so times near a DST switch land right
  let at = asUtc - offset(asUtc);
  at = asUtc - offset(at);
  return new Date(at);
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** The VEVENT lines for one game. Once final, the title carries the score. */
function eventLines(g: Game, opponent: string, now: Date): string[] {
  const start = zonedToUtc(g.date), end = new Date(start.getTime() + GAME_MINUTES * 60_000);
  const title = g.status === 'final' && g.ourScore != null && g.theirScore != null
    ? `Knights ${g.ourScore}-${g.theirScore} ${opponent} (Final)` : `Knights vs ${opponent}`;
  return [
    'BEGIN:VEVENT',
    `UID:${g.id}@deknightshockey.com`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title)}`,
    ...(g.location ? [`LOCATION:${esc(locationLine(g.location))}`] : []),
    `URL:${SITE}/game/${g.id}`,
    'END:VEVENT',
  ];
}
const HEAD = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Delaware Knights Hockey//Schedule//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];

/** One game as its own calendar file (the per-game "Add to calendar" download). */
export function gameIcs(g: Game, opponent: string, now = new Date()): string {
  return [...HEAD, ...eventLines({ ...g, status: 'scheduled' }, opponent, now), 'END:VCALENDAR', ''].join('\r\n');
}

/** The subscribable feed: every game that isn't cancelled. Calendar apps re-fetch it, so changes show up on their own. */
export function calendarFeed(games: Game[], opponentOf: (g: Game) => string, now = new Date()): string {
  const events = games.filter((g) => g.status !== 'cancelled').flatMap((g) => eventLines(g, opponentOf(g), now));
  return [...HEAD, 'X-WR-CALNAME:Knights Hockey', 'X-WR-TIMEZONE:America/New_York', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H', ...events, 'END:VCALENDAR', ''].join('\r\n');
}

export const icsFileName = (g: Game, opponent: string) =>
  `knights-vs-${opponent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${g.date.slice(0, 10)}.ics`;
