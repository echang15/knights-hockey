// Checks the games branch of api/src/router.ts validate(). Run: npx -w infra tsx ../scripts/check-game-validate.ts
import assert from 'node:assert/strict';
import { validate } from '../api/src/router';

const base = { id: 'g1', date: '2026-12-17T20:55', opponent: 'X', location: '', status: 'final' };
const goal = { id: 'p1', type: 'goal', scorer: 'pa', a1: 'pb' };
const pen = { id: 'p2', type: 'penalty', player: 'pa', infraction: 'Roughing', minutes: 2, servedBy: 'pa' };
const ok = { ...base, plays: [goal, pen], played: ['p1'], goalies: [{ playerId: 'g1', sa: 20, ga: 3 }] };
assert.equal(validate('games', ok), null);
assert.equal(validate('games', base), null); // older games without plays still save

const bad: [string, unknown][] = [
  ['unknown play type', { ...ok, plays: [{ id: 'x', type: 'fight', scorer: 'pa' }] }],
  ['goal without scorer', { ...ok, plays: [{ id: 'x', type: 'goal' }] }],
  ['penalty minutes 3', { ...ok, plays: [{ ...pen, minutes: 3 }] }],
  ['long infraction', { ...ok, plays: [{ ...pen, infraction: 'x'.repeat(41) }] }],
  ['too many plays', { ...ok, plays: Array.from({ length: 201 }, (_, i) => ({ ...goal, id: `p${i}` })) }],
  ['bad played id', { ...ok, played: ['not ok!'] }],
  ['negative goalie SA', { ...ok, goalies: [{ playerId: 'g1', sa: -1 }] }],
];
for (const [why, body] of bad) assert.equal(typeof validate('games', body), 'string', `should reject: ${why}`);
// periods, goal flags, skater and goalie extras
assert.equal(validate('games', { ...ok, plays: [{ ...goal, period: '2', ppg: true, gwg: true }, { ...pen, period: 'OT' }], skaters: [{ playerId: 'pa', sog: 3, soAtt: 1, soG: 0 }], goalies: [{ playerId: 'g1', sa: 20, ga: 2, soSA: 3, soGA: 1, decision: true, shutout: false }] }), null);
for (const [why, body] of [
  ['period 4', { ...ok, plays: [{ ...goal, period: '4' }] }],
  ['ppg not a boolean', { ...ok, plays: [{ ...goal, ppg: 'yes' }] }],
  ['negative skater SOG', { ...ok, skaters: [{ playerId: 'pa', sog: -1 }] }],
  ['decision not a boolean', { ...ok, goalies: [{ playerId: 'g1', decision: 'x' }] }],
] as const) assert.equal(typeof validate('games', body), 'string', `should reject: ${why}`);

// penalty shots: a scored one is a goal with ps (no assists); a missed one names the shooter
assert.equal(validate('games', { ...ok, plays: [{ id: 'q1', type: 'goal', scorer: 'pa', ps: true }, { id: 'q2', type: 'psmiss', shooter: 'pb', period: '2' }] }), null);
for (const [why, body] of [
  ['ps not a boolean', { ...ok, plays: [{ id: 'q1', type: 'goal', scorer: 'pa', ps: 'yes' }] }],
  ['assisted penalty shot', { ...ok, plays: [{ id: 'q1', type: 'goal', scorer: 'pa', a1: 'pb', ps: true }] }],
  ['missed shot without shooter', { ...ok, plays: [{ id: 'q2', type: 'psmiss' }] }],
] as const) assert.equal(typeof validate('games', body), 'string', `should reject: ${why}`);

// recap audio: a site audio file only
assert.equal(validate('games', { ...ok, recapAudio: '/audio/g-2026-12-17-recap.m4a' }), null);
for (const bad of ['https://evil.example/x.mp3', '/audio/../secret.m4a', '/photos/x.jpg', 42])
  assert.equal(typeof validate('games', { ...ok, recapAudio: bad }), 'string', `should reject recapAudio ${bad}`);

// seasons
assert.equal(validate('seasons', { id: 's1', name: "Fall '26 / Winter '27", start: '2026-10-01' }), null);
for (const [why, body] of [['empty name', { name: '  ', start: '2026-10-01' }], ['long name', { name: 'x'.repeat(61), start: '2026-10-01' }], ['bad start', { name: 'Spring', start: '2026-10' }]] as const)
  assert.equal(typeof validate('seasons', body), 'string', `season should reject: ${why}`);
console.log('ok');
// opponent goals: just a period
assert.equal(validate('games', { ...ok, plays: [{ id: 'o1', type: 'oppgoal', period: '3' }, { id: 'o2', type: 'oppgoal' }] }), null);
assert.equal(typeof validate('games', { ...ok, plays: [{ id: 'o1', type: 'oppgoal', period: '5' }] }), 'string');
console.log('ok (oppgoal)');
