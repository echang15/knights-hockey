// Checks the game-day captain email (shared/digest.ts). Run: npx -w infra tsx ../scripts/check-digest.ts
import assert from 'node:assert/strict';
import { gameDayDigest, nyDate, nyHour } from '../shared/digest';
import type { Checkin, Game, Player, Team } from '../shared/types';

const pl = (id: string, number: number, name: string, position: Player['position'], extra: Partial<Player> = {}): Player => ({ id, number, name, position, ...extra });
const players = [pl('a', 12, 'Jeff Bell', 'F', { captain: 'C' }), pl('b', 81, 'Ryan Harrison', 'F', { captain: 'A' }), pl('c', 18, 'Rob Riedel', 'D', { captain: 'A' }),
  pl('d', 29, 'Nick Wickwire', 'G'), pl('e', 44, 'Frank Purfield', 'D'), pl('f', 2, 'Elliot Burg', 'F'), pl('old', 5, 'Old Timer', 'F', { retired: true })];
const teams: Team[] = [{ id: 't1', name: 'Blue Wings' }];
const games: Game[] = [
  { id: 'g1', date: '2026-12-17T20:55', opponent: 'Blue Wings', opponentId: 't1', location: 'UD Rust', status: 'scheduled', playoff: true },
  { id: 'g0', date: '2026-12-10T20:55', opponent: 'Zombies', location: 'UD Gold', status: 'final' },
  { id: 'g2', date: '2026-12-17T22:30', opponent: 'Clams', location: 'UD Gold', status: 'cancelled' },
];
const ci = (playerId: string, status: 'in' | 'out', gameId = 'g1'): Checkin => ({ id: `${gameId}.${playerId}`, gameId, playerId, status, at: '' });
const checkins = [ci('a', 'in'), ci('d', 'in'), ci('e', 'out'), ci('b', 'in', 'g0')];

const d = gameDayDigest('2026-12-17', games, players, checkins, teams, 'https://deknightshockey.com')!;
assert.equal(d.subject, 'Game day: Knights vs Blue Wings, 8:55 PM (Playoffs)');
// in / out / no response, by position; retired players and other games' check-ins don't count; cancelled games skipped
assert.ok(d.text.includes('IN (2): F #12 Jeff Bell · G #29 Nick Wickwire'), d.text);
assert.ok(d.text.includes('OUT (1): D #44 Frank Purfield'), d.text);
assert.ok(d.text.includes('NO RESPONSE (3): F #2 Elliot Burg, #81 Ryan Harrison · D #18 Rob Riedel'), d.text);
assert.ok(!d.text.includes('Old Timer') && !d.text.includes('Clams'));
assert.ok(d.text.includes('8:55 PM · UD Rust') && d.text.includes('https://deknightshockey.com/game/g1'));
assert.ok(d.html.includes('<h2') && d.html.includes('Jeff Bell'));
// no game that day: nothing to send
assert.equal(gameDayDigest('2026-12-18', games, players, checkins, teams, 'https://x'), null);
// recipients helpers: New York local date/hour from an instant (DST-aware)
assert.equal(nyDate(new Date('2026-12-17T14:00:00Z')), '2026-12-17'); // 9 AM EST
assert.equal(nyHour(new Date('2026-12-17T14:00:00Z')), 9);
assert.equal(nyHour(new Date('2027-07-01T13:00:00Z')), 9); // 9 AM EDT
console.log('ok');
