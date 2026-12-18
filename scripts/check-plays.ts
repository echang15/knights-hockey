// Checks for shared/plays.ts. Run: npx -w infra tsx ../scripts/check-plays.ts
import assert from 'node:assert/strict';
import { describePlay, linesFromPlays, playerGroups } from '../shared/plays';
import type { Checkin, Game, Play, Player } from '../shared/types';

const pl = (id: string, number: number, name: string, extra: Partial<Player> = {}): Player => ({ id, number, name, position: 'F', ...extra });
const P = [pl('ry', 81, 'Ryan Harrison'), pl('dm', 10, 'Dan Meany'), pl('sm', 24, 'Stephen Mulry'), pl('rr', 18, 'Rob Riedel'),
  pl('old', 5, 'Old Timer', { retired: true }), pl('gk', 30, 'Goalie', { position: 'G' })];

// sentences, as on the game page
assert.equal(describePlay({ id: '1', type: 'goal', scorer: 'ry', a1: 'dm', a2: 'sm' }, P), 'Goal by #81 Ryan Harrison (assisted by #10 Dan Meany and #24 Stephen Mulry)');
assert.equal(describePlay({ id: '1', type: 'goal', scorer: 'ry', a1: 'dm' }, P), 'Goal by #81 Ryan Harrison (assisted by #10 Dan Meany)');
assert.equal(describePlay({ id: '1', type: 'goal', scorer: 'ry' }, P), 'Goal by #81 Ryan Harrison (unassisted)');
assert.equal(describePlay({ id: '2', type: 'penalty', player: 'rr', infraction: 'Roughing', minutes: 2, servedBy: 'rr' }, P), '#18 Rob Riedel, 2 minutes for roughing (served by #18 Rob Riedel)');
assert.ok(describePlay({ id: '3', type: 'goal', scorer: 'old' }, P).startsWith('Goal by #5 Old Timer')); // retired players still read right
assert.equal(describePlay({ id: '4', type: 'goal', scorer: 'nobody' }, P), 'Goal by Unknown player (unassisted)');

// lines: played first, then play participants, then goalies; g/a/pim from plays; PIM to the penalized player, not the server
const plays: Play[] = [
  { id: 'a', type: 'goal', scorer: 'ry', a1: 'dm', a2: 'sm' },
  { id: 'b', type: 'goal', scorer: 'ry', a1: 'dm' },
  { id: 'c', type: 'penalty', player: 'rr', infraction: 'Roughing', minutes: 2, servedBy: 'sm' },
];
assert.deepEqual(linesFromPlays(plays, ['ry', 'dm', 'sm', 'rr', 'x'], [{ playerId: 'gk', sa: 30, ga: 2 }]),
  [{ playerId: 'ry', g: 2 }, { playerId: 'dm', a: 2 }, { playerId: 'sm', a: 1 }, { playerId: 'rr', pim: 2 }, { playerId: 'x' }, { playerId: 'gk', sa: 30, ga: 2 }]);
// removing a play takes its stats out
assert.deepEqual(linesFromPlays(plays.filter((p) => p.id !== 'b'), ['ry', 'dm'], []).slice(0, 2), [{ playerId: 'ry', g: 1 }, { playerId: 'dm', a: 1 }]);
// a player with a play gets a line even if not ticked as played
assert.deepEqual(linesFromPlays([{ id: 'z', type: 'goal', scorer: 'ry' }], [], []), [{ playerId: 'ry', g: 1 }]);

// dropdown groups: checked in first, then other active players, by number; retired only if already in this game's plays
const game: Game = { id: 'g1', date: '2026-12-17T20:55', opponent: 'X', location: '', status: 'scheduled' };
const ci = (playerId: string, status: 'in' | 'out', gameId = 'g1'): Checkin => ({ id: `${gameId}.${playerId}`, gameId, playerId, status, at: '' });
const grp = playerGroups(P, game, [ci('ry', 'in'), ci('dm', 'in'), ci('rr', 'out'), ci('sm', 'in', 'other')]);
assert.deepEqual(grp.checkedIn.map((p) => p.id), ['dm', 'ry']);
assert.deepEqual(grp.others.map((p) => p.id), ['rr', 'sm', 'gk']);
const grp2 = playerGroups(P, { ...game, plays: [{ id: 'q', type: 'goal', scorer: 'old' }] }, []);
assert.deepEqual(grp2.others.map((p) => p.id), ['old', 'dm', 'rr', 'sm', 'gk', 'ry']);
console.log('ok');
