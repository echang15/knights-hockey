// Game page summaries: scoring by period, team stat strip, prev/next. Run: npx -w infra tsx ../scripts/check-game-summary.ts
import assert from 'node:assert/strict';
import { describePlay, linesFromPlays, boxScore, playersIn, teamStats, neighbours } from '../shared/plays';
import type { Game, Play } from '../shared/types';

const base: Game = { id: 'g', date: '2026-12-10T20:55', opponent: 'Bears', location: '', status: 'final', ourScore: 3, theirScore: 2 };
const plays: Play[] = [
  { id: 'a', type: 'goal', scorer: 'ry', period: '1', ppg: true },
  { id: 'b', type: 'oppgoal', period: '1' },
  { id: 'c', type: 'penalty', player: 'rr', infraction: 'Roughing', minutes: 2, period: '2' },
  { id: 'd', type: 'goal', scorer: 'dm', period: '2', shg: true },
  { id: 'e', type: 'oppgoal', period: '3' },
  { id: 'f', type: 'goal', scorer: 'ry', period: '3', ps: true },
  { id: 'h', type: 'penalty', player: 'dm', infraction: 'Tripping', minutes: 4, period: '3' },
];
// opponent goals count for nobody's stat line and involve no Knights player
assert.deepEqual(linesFromPlays([{ id: 'b', type: 'oppgoal', period: '1' }], ['ry'], []), [{ playerId: 'ry' }]);
assert.deepEqual(playersIn({ id: 'b', type: 'oppgoal' }), []);
assert.equal(describePlay({ id: 'b', type: 'oppgoal' }, []), 'Opponent goal');

// TV-style box score: 1st 2nd 3rd [OT] [SO] T SOG, one row per team
const box = boxScore({ ...base, plays, goalies: [{ playerId: 'g1', sa: 20, ga: 2 }], skaters: [{ playerId: 'ry', sog: 5 }, { playerId: 'dm', sog: 3 }] })!;
assert.deepEqual(box.cols, ['1st', '2nd', '3rd']);
assert.deepEqual(box.rows, [{ team: 'us', cells: [1, 1, 1], total: 3, shots: 8 }, { team: 'them', cells: [1, 0, 1], total: 2, shots: 20 }]);
// every final game gets one; a row's periods show only when its logged goals add up to the score (else dashes)
const bare = boxScore({ ...base })!;
assert.deepEqual(bare.rows, [{ team: 'us', cells: [null, null, null], total: 3, shots: null }, { team: 'them', cells: [null, null, null], total: 2, shots: null }]);
const noOpp = boxScore({ ...base, plays: plays.filter((p) => p.type !== 'oppgoal') })!;
assert.deepEqual([noOpp.rows[0].cells, noOpp.rows[1].cells], [[1, 1, 1], [null, null, null]]);
assert.deepEqual(boxScore({ ...base, theirScore: 0, plays: plays.filter((p) => p.type !== 'oppgoal') })!.rows[1].cells, [0, 0, 0]); // shutout: zeros are facts
assert.deepEqual(boxScore({ ...base, plays: plays.slice(0, 2) })!.rows[0].cells, [null, null, null]); // 1 of 3 goals logged
assert.equal(boxScore({ ...base, status: 'scheduled' }), null);
// overtime column when it went to OT; shootout column credits the winner the deciding goal
const otBox = boxScore({ ...base, decision: 'OT', ourScore: 4, plays: [...plays, { id: 'o', type: 'goal', scorer: 'ry', period: 'OT' }] })!;
assert.deepEqual(otBox.cols, ['1st', '2nd', '3rd', 'OT']);
assert.deepEqual(otBox.rows.map((r) => r.cells), [[1, 1, 1, 1], [1, 0, 1, 0]]);
const soBox = boxScore({ ...base, decision: 'SO', ourScore: 3, theirScore: 2, plays: plays.filter((p) => p.id !== 'f') })!; // 2-2 after OT, Knights win the shootout
assert.deepEqual(soBox.cols, ['1st', '2nd', '3rd', 'OT', 'SO']);
assert.deepEqual(soBox.rows.map((r) => r.cells), [[1, 1, 0, 0, 1], [1, 0, 1, 0, 0]]);

// team stat strip
assert.deepEqual(teamStats({ ...base, plays, goalies: [{ playerId: 'g1', sa: 20, ga: 1 }, { playerId: 'g2', sa: 8, ga: 1 }] }), { ppg: 1, shg: 1, pim: 6, shotsAgainst: 28, penaltyShots: 1 });
assert.deepEqual(teamStats({ ...base }), { ppg: 0, shg: 0, pim: 0, shotsAgainst: undefined, penaltyShots: 0 });
assert.equal(teamStats({ ...base, plays: [{ id: 'm', type: 'psmiss', shooter: 'ry' }] }).penaltyShots, 1);

// previous / next game by date (cancelled games skipped)
const gs = [{ ...base, id: 'x3', date: '2026-12-17T20:55' }, { ...base, id: 'x1', date: '2026-12-03T20:55' }, { ...base, id: 'x2', date: '2026-12-10T20:55' }, { ...base, id: 'xc', date: '2026-12-12T20:55', status: 'cancelled' as const }];
assert.deepEqual([neighbours(gs, 'x2').prev?.id, neighbours(gs, 'x2').next?.id], ['x1', 'x3']);
assert.deepEqual([neighbours(gs, 'x1').prev, neighbours(gs, 'x3').next], [undefined, undefined]);
console.log('ok');
