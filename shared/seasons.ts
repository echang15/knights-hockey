// Named seasons: a game belongs to the season with the latest start on or before its date.
// When no named season covers a date, the old calendar label ("2026-27") is used, so nothing goes missing.
import type { Season } from './types';

const day = (iso: string) => iso.slice(0, 10);
const newestFirst = (seasons: Season[]) => [...seasons].sort((a, b) => b.start.localeCompare(a.start));

/** The old calendar label: seasons starting in `startMonth`, e.g. 2026-11-14 -> "2026-27". */
export function calendarSeason(iso: string, startMonth = 8): string {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7));
  const start = m >= startMonth ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** The named season a date falls in, else its calendar label. */
export function seasonFor(iso: string, seasons: Season[]): string {
  return newestFirst(seasons).find((s) => s.start <= day(iso))?.name ?? calendarSeason(iso);
}

/** The latest season that has started by `today`; before any has, the old rule (newest game's calendar label, else today's). */
export function currentSeasonName(seasons: Season[], today: string, games: { date: string }[]): string {
  const started = newestFirst(seasons).find((s) => s.start <= day(today));
  if (started) return started.name;
  const newest = [...games].sort((a, b) => b.date.localeCompare(a.date))[0];
  return calendarSeason(newest ? newest.date : today);
}

export function seasonStatus(s: Season, seasons: Season[], today: string): 'current' | 'upcoming' | 'past' {
  if (s.start > day(today)) return 'upcoming';
  return newestFirst(seasons).find((x) => x.start <= day(today))?.id === s.id ? 'current' : 'past';
}

/** Season labels newest first: named seasons by start date, calendar labels as starting Aug 1 of their year, anything else last. */
export function seasonOrder(labels: string[], seasons: Season[]): string[] {
  const key = (l: string) => seasons.find((s) => s.name === l)?.start ?? (/^(\d{4})-\d{2}$/.exec(l) ? `${l.slice(0, 4)}-08-01` : '');
  return [...labels].sort((a, b) => key(b).localeCompare(key(a)) || b.localeCompare(a));
}
