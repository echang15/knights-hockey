// Checks shared/playoffs.ts and playoff-flag validation. Run: npx -w infra tsx ../scripts/check-playoffs.ts
import assert from 'node:assert/strict';
import { playoffTime } from '../shared/playoffs';
import { validate } from '../api/src/router';
import type { Game } from '../shared/types';

const g = (id: string, date: string, status: Game['status'], playoff?: boolean): Game => ({ id, date, opponent: 'X', location: '', status, ...(playoff && { playoff }) });
const now = '2027-03-01T12:00';
// regular season only: no playoff hype
assert.equal(playoffTime([g('a', '2027-03-05T20:00', 'scheduled')], now), false);
// an upcoming playoff game on the schedule: hype on
assert.equal(playoffTime([g('a', '2027-03-05T20:00', 'scheduled', true)], now), true);
// still on today (game later tonight) counts
assert.equal(playoffTime([g('a', '2027-03-01T21:00', 'scheduled', true)], now), true);
// playoffs played out (final) or past-dated: back to the regular hype video
assert.equal(playoffTime([g('a', '2027-02-20T20:00', 'final', true)], now), false);
assert.equal(playoffTime([g('a', '2027-02-20T20:00', 'scheduled', true)], now), false);
// a cancelled playoff game doesn't count
assert.equal(playoffTime([g('a', '2027-03-05T20:00', 'cancelled', true)], now), false);

const base = { id: 'g1', date: '2027-03-05T20:00', opponent: 'X', location: '', status: 'scheduled' };
assert.equal(validate('games', { ...base, playoff: true }), null);
assert.equal(typeof validate('games', { ...base, playoff: 'yes' }), 'string');
console.log('ok');
