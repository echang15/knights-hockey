// Checks for shared/scoring.ts. Run: npx -w infra tsx ../scripts/check-scoring.ts
import assert from 'node:assert/strict';
import { scoringRoster } from '../shared/scoring';
import type { Checkin, Game, Player } from '../shared/types';

const pl = (id: string, number: number, extra: Partial<Player> = {}): Player => ({ id, name: id, number, position: 'F', ...extra });
const players = [pl('a', 9), pl('b', 4), pl('c', 12), pl('d', 2), pl('alum', 7, { retired: true }), pl('alumScored', 88, { retired: true })];
const game: Game = { id: 'g1', date: '2026-12-17T20:55', opponent: 'X', location: '', status: 'final', lines: [{ playerId: 'alumScored', g: 1 }] };
const ci = (playerId: string, status: 'in' | 'out', gameId = 'g1'): Checkin => ({ id: `${gameId}.${playerId}`, gameId, playerId, status, at: '' });
const checkins = [ci('c', 'in'), ci('a', 'in'), ci('b', 'out'), ci('d', 'in', 'other-game')];

const rows = scoringRoster(players, game, checkins);
// checked in (by number), then no reply, then out; retired only if they already have a line in this game
assert.deepEqual(rows.map((r) => r.player.id), ['a', 'c', 'd', 'alumScored', 'b']);
assert.deepEqual(rows.map((r) => r.status), ['in', 'in', undefined, undefined, 'out']);
assert.ok(!rows.some((r) => r.player.id === 'alum'));

// skaters first, then goalies (each group: in, no reply, out; then number)
const withG = [...players, pl('g1', 1, { position: 'G' }), pl('g30', 30, { position: 'G' })];
const rowsG = scoringRoster(withG, game, [...checkins, ci('g30', 'in')]);
assert.deepEqual(rowsG.map((r) => r.player.id), ['a', 'c', 'd', 'alumScored', 'b', 'g30', 'g1']);
console.log('ok');
