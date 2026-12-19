// Game page summaries: scoring by period, team stat strip, prev/next. Run: npx -w infra tsx ../scripts/check-game-summary.ts
import assert from 'node:assert/strict';
import { describePlay, linesFromPlays, periodSummary, playersIn, teamStats, neighbours } from '../shared/plays';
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

// by period: 1st-3rd always, OT only when something happened in it; totals are the final score
assert.deepEqual(periodSummary({ ...base, plays }), { periods: [{ period: '1', us: 1, them: 1 }, { period: '2', us: 1, them: 0 }, { period: '3', us: 1, them: 1 }], us: 3, them: 2 });
const ot = periodSummary({ ...base, decision: 'OT', plays: [...plays, { id: 'o', type: 'goal', scorer: 'ry', period: 'OT' }], ourScore: 4 })!;
assert.deepEqual(ot.periods.map((p) => p.period), ['1', '2', '3', 'OT']);
// not shown: not final, no periods logged, or opponent goals never logged (a 0 there would be a guess)
assert.equal(periodSummary({ ...base, status: 'scheduled', plays }), null);
assert.equal(periodSummary({ ...base, plays: plays.map(({ period, ...p }) => p as Play) }), null);
assert.equal(periodSummary({ ...base, plays: plays.filter((p) => p.type !== 'oppgoal') }), null);
// ...but a shutout needs no opponent goals to be complete
assert.ok(periodSummary({ ...base, theirScore: 0, plays: plays.filter((p) => p.type !== 'oppgoal') }));

// team stat strip
assert.deepEqual(teamStats({ ...base, plays, goalies: [{ playerId: 'g1', sa: 20, ga: 1 }, { playerId: 'g2', sa: 8, ga: 1 }] }), { ppg: 1, shg: 1, pim: 6, shotsAgainst: 28, penaltyShots: 1 });
assert.deepEqual(teamStats({ ...base }), { ppg: 0, shg: 0, pim: 0, shotsAgainst: undefined, penaltyShots: 0 });
assert.equal(teamStats({ ...base, plays: [{ id: 'm', type: 'psmiss', shooter: 'ry' }] }).penaltyShots, 1);

// previous / next game by date (cancelled games skipped)
const gs = [{ ...base, id: 'x3', date: '2026-12-17T20:55' }, { ...base, id: 'x1', date: '2026-12-03T20:55' }, { ...base, id: 'x2', date: '2026-12-10T20:55' }, { ...base, id: 'xc', date: '2026-12-12T20:55', status: 'cancelled' as const }];
assert.deepEqual([neighbours(gs, 'x2').prev?.id, neighbours(gs, 'x2').next?.id], ['x1', 'x3']);
assert.deepEqual([neighbours(gs, 'x1').prev, neighbours(gs, 'x3').next], [undefined, undefined]);
console.log('ok');
