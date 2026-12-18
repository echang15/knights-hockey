// Checks the per-game awards (Macho Man, Wrench) in shared/awards.ts. Run: npx -w infra tsx ../scripts/check-awards.ts
import assert from 'node:assert/strict';
import { AWARDS, awardTally, playerAwards } from '../shared/awards';
import { validate } from '../api/src/router';
import type { Game } from '../shared/types';

const g = (id: string, macho?: string, wrench?: string, status: Game['status'] = 'final'): Game =>
  ({ id, date: '2026-12-17T20:55', opponent: 'X', location: '', status, awards: { ...(macho && { macho }), ...(wrench && { wrench }) } });
const games = [g('1', 'fp', 'jb'), g('2', 'fp'), g('3', 'rh', 'fp'), g('4', 'zz', 'zz', 'cancelled'), { ...g('5'), awards: undefined }];

assert.deepEqual(AWARDS.map((a) => a.label), ['Macho Man', 'Wrench']);
// most first, then by who got there first (game order); cancelled games don't count
assert.deepEqual(awardTally(games, 'macho'), [{ playerId: 'fp', count: 2 }, { playerId: 'rh', count: 1 }]);
assert.deepEqual(awardTally(games, 'wrench'), [{ playerId: 'jb', count: 1 }, { playerId: 'fp', count: 1 }]);
assert.deepEqual(playerAwards('fp', games), { macho: 2, wrench: 1 });
assert.deepEqual(playerAwards('nobody', games), { macho: 0, wrench: 0 });

const base = { id: 'g1', date: '2026-12-17T20:55', opponent: 'X', location: '', status: 'final' };
assert.equal(validate('games', { ...base, awards: { macho: 'fp', wrench: 'jb' } }), null);
assert.equal(typeof validate('games', { ...base, awards: { macho: 'not ok!' } }), 'string');
assert.equal(typeof validate('games', { ...base, awards: { mvp: 'fp' } }), 'string');
console.log('ok');
