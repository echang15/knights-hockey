// Checks for shared/ics.ts. Run: npx -w infra tsx ../scripts/check-ics.ts
import assert from 'node:assert/strict';
import { gameIcs, icsFileName, zonedToUtc } from '../shared/ics';
import type { Game } from '../shared/types';

// rink time (Eastern) -> UTC, across standard and daylight time
assert.equal(zonedToUtc('2026-11-18T21:05').toISOString(), '2026-11-19T02:05:00.000Z');
assert.equal(zonedToUtc('2026-07-04T19:00').toISOString(), '2026-07-04T23:00:00.000Z');

const g: Game = { id: 'g-2026-11-18', date: '2026-11-18T21:05', opponent: 'Lawn Quenchers', location: 'UD Gold, Newark; DE', status: 'scheduled' };
const ics = gameIcs(g, 'Lawn Quenchers', new Date('2026-12-18T12:00:00Z'));
const lines = ics.split('\r\n');
assert.equal(lines[0], 'BEGIN:VCALENDAR');
assert.ok(lines.includes('DTSTART:20261119T020500Z'));
assert.ok(lines.includes('DTEND:20261119T030500Z')); // one hour
assert.ok(lines.includes('SUMMARY:Knights vs Lawn Quenchers'));
assert.ok(lines.includes('LOCATION:UD Gold\\, Newark\\; DE')); // commas and semicolons escaped
assert.ok(lines.includes('UID:g-2026-11-18@deknightshockey.com'));
assert.ok(lines.includes('DTSTAMP:20261218T120000Z'));
assert.ok(lines.some((l) => l.startsWith('URL:https://deknightshockey.com/game/g-2026-11-18')));
assert.equal(lines.at(-2), 'END:VCALENDAR');
assert.ok(ics.endsWith('\r\n'));
// no location: no LOCATION line
assert.ok(!gameIcs({ ...g, location: '' }, 'X').includes('LOCATION'));
assert.equal(icsFileName(g, 'Lawn Quenchers'), 'knights-vs-lawn-quenchers-2026-11-18.ics');
console.log('ok');

// ---- subscription feed: every game, one calendar
import { calendarFeed } from '../shared/ics';
{
  const gs: Game[] = [
    { id: 'g1', date: '2026-11-18T21:05', opponent: 'Lawn Quenchers', location: 'UD Gold', status: 'final', ourScore: 6, theirScore: 5 },
    { id: 'g2', date: '2027-01-04T20:40', opponent: 'Misfits', location: 'UD Rust', status: 'scheduled' },
    { id: 'g3', date: '2027-01-12T21:00', opponent: 'Crawfish', location: '', status: 'cancelled' },
  ];
  const feed = calendarFeed(gs, (g) => g.opponent, new Date('2026-12-18T12:00:00Z'));
  const L = feed.split('\r\n');
  assert.equal(L[0], 'BEGIN:VCALENDAR');
  assert.ok(L.includes('X-WR-CALNAME:Knights Hockey'));
  assert.equal(L.filter((l) => l === 'BEGIN:VEVENT').length, 2); // cancelled games left out
  assert.ok(L.includes('SUMMARY:Knights 6-5 Lawn Quenchers (Final)')); // results show once final
  assert.ok(L.includes('SUMMARY:Knights vs Misfits'));
  assert.ok(L.includes('UID:g2@deknightshockey.com'));
  assert.equal(L.filter((l) => l === 'END:VCALENDAR').length, 1);
  console.log('ok (feed)');
}
