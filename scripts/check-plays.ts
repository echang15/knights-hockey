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

// ---- periods, goal types, skater shots/shootouts, goalie results
import { goalTags, periodLabel, withSingleGwg, playersIn, replacePlay } from '../shared/plays';
{
  const flagged: Play[] = [
    { id: 'f1', type: 'goal', scorer: 'ry', period: '2', ppg: true, gwg: true },
    { id: 'f2', type: 'goal', scorer: 'ry', period: '3', shg: true, gtg: true },
  ];
  const L = linesFromPlays(flagged, [], []);
  assert.deepEqual(L, [{ playerId: 'ry', g: 2, ppg: 1, gwg: 1, shg: 1, gtg: 1 }]);
  // one game-winner per game
  const two: Play[] = [{ id: 'x', type: 'goal', scorer: 'ry', gwg: true }, { id: 'y', type: 'goal', scorer: 'dm', gwg: true }];
  assert.deepEqual(withSingleGwg(two, 'y').map((p) => p.type === 'goal' && !!p.gwg), [false, true]);
  // skater shots always count; shootout numbers only when decided in a shootout
  const sk = [{ playerId: 'ry', sog: 4, soAtt: 1, soG: 1 }];
  assert.deepEqual(linesFromPlays([], ['ry'], [], sk, { our: 3, their: 2, decision: 'SO' }), [{ playerId: 'ry', sog: 4, soAtt: 1, soG: 1 }]);
  assert.deepEqual(linesFromPlays([], ['ry'], [], sk, { our: 3, their: 2, decision: 'REG' }), [{ playerId: 'ry', sog: 4 }]);
  // goalies: only the decision goalie gets the result; both keep SA/GA; shutout by default at 0 against
  const gl = [{ playerId: 'gk', sa: 20, ga: 2, decision: true, soSA: 3, soGA: 1 }, { playerId: 'g2', sa: 5, ga: 1 }];
  const r = (our: number, their: number, decision?: 'REG' | 'OT' | 'SO') => linesFromPlays([], [], gl, [], { our, their, decision });
  assert.deepEqual(r(3, 2, 'REG'), [{ playerId: 'gk', sa: 20, ga: 2, w: 1 }, { playerId: 'g2', sa: 5, ga: 1 }]);
  assert.deepEqual(r(3, 4, 'OT')[0], { playerId: 'gk', sa: 20, ga: 2, otl: 1 });
  assert.deepEqual(r(1, 3, 'REG')[0], { playerId: 'gk', sa: 20, ga: 2, l: 1 });
  assert.deepEqual(r(3, 2, 'SO')[0], { playerId: 'gk', sa: 20, ga: 2, w: 1, soSA: 3, soGA: 1 });
  assert.deepEqual(r(2, 0, 'REG')[0], { playerId: 'gk', sa: 20, ga: 2, w: 1, so: 1 });
  assert.deepEqual(linesFromPlays([], [], [{ ...gl[0], shutout: false }], [], { our: 2, their: 0, decision: 'REG' })[0], { playerId: 'gk', sa: 20, ga: 2, w: 1 });
  assert.deepEqual(linesFromPlays([], [], gl, [])[0], { playerId: 'gk', sa: 20, ga: 2 }); // not final yet: no result
  assert.equal(periodLabel('2'), '2nd'); assert.equal(periodLabel('OT'), 'OT'); assert.equal(periodLabel(undefined), 'Period not recorded');
  assert.deepEqual(goalTags({ id: 'z', type: 'goal', scorer: 'ry', gwg: true, ppg: true, gtg: false }), ['PPG', 'GWG']);
  // penalty shots: a scored one is a goal (no assists) tagged PS; a missed one is logged but counts for nothing
  const psGoal: Play = { id: 'ps1', type: 'goal', scorer: 'ry', ps: true, period: '3' };
  const psMiss: Play = { id: 'ps2', type: 'psmiss', shooter: 'dm', period: '2' };
  assert.equal(describePlay(psGoal, P), 'Penalty-shot goal by #81 Ryan Harrison');
  assert.equal(describePlay(psMiss, P), 'Penalty shot by #10 Dan Meany (no goal)');
  assert.deepEqual(goalTags(psGoal), ['PS']);
  assert.deepEqual(goalTags(psMiss), []);
  assert.deepEqual(linesFromPlays([psGoal, psMiss], [], []), [{ playerId: 'ry', g: 1 }]);
  assert.deepEqual(playersIn(psMiss), ['dm']);
  // editing a play keeps its place in the log; a GWG edit clears the flag elsewhere
  const log: Play[] = [{ id: 'e1', type: 'goal', scorer: 'ry', gwg: true }, { id: 'e2', type: 'goal', scorer: 'dm' }, psMiss];
  assert.deepEqual(replacePlay(log, { id: 'e2', type: 'goal', scorer: 'sm', a1: 'ry' }).map((x) => x.id), ['e1', 'e2', 'ps2']);
  assert.equal((replacePlay(log, { id: 'e2', type: 'goal', scorer: 'sm' })[1] as { scorer: string }).scorer, 'sm');
  assert.deepEqual(replacePlay(log, { id: 'e2', type: 'goal', scorer: 'dm', gwg: true }).map((x) => x.type === 'goal' && !!x.gwg), [false, true, false]);
  assert.deepEqual(replacePlay(log, { id: 'e2', type: 'penalty', player: 'dm', infraction: 'Hooking', minutes: 2 })[1].type, 'penalty');
  console.log('ok (extras)');
}
