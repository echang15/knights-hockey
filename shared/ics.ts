// Calendar (.ics) files for scheduled games.
import type { Game } from './types';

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

/** One VEVENT for the game, against the opponent's current name. */
export function gameIcs(g: Game, opponent: string, now = new Date()): string {
  const start = zonedToUtc(g.date), end = new Date(start.getTime() + GAME_MINUTES * 60_000);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Delaware Knights Hockey//Schedule//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${g.id}@deknightshockey.com`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(`Knights vs ${opponent}`)}`,
    ...(g.location ? [`LOCATION:${esc(g.location)}`] : []),
    `URL:${SITE}/game/${g.id}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export const icsFileName = (g: Game, opponent: string) =>
  `knights-vs-${opponent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${g.date.slice(0, 10)}.ics`;
