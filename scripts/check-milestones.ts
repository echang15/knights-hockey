// Checks web/src/milestones.ts. Run: npx -w infra tsx ../scripts/check-milestones.ts
import assert from 'node:assert/strict';
import { milestoneWatch, nextClub } from '../web/src/milestones';
import type { HonorSection, Player, SeasonStat } from '../shared/types';

const clubs: HonorSection[] = [300, 400, 500].map((n, i) => ({ id: `c${n}`, title: `Knight's ${n} Club`, style: 'clubs', order: i, entries: [] }));
assert.deepEqual(nextClub(290, clubs), 300);
assert.deepEqual(nextClub(300, clubs), 400); // reaching a club, the next one is the target
assert.equal(nextClub(520, clubs), undefined); // beyond the biggest club: nothing to chase

const pl = (id: string, retired = false): Player => ({ id, name: id, number: 1, position: 'F', retired });
const players = [pl('close'), pl('far'), pl('done'), pl('old', true)];
const st = (playerId: string, g: number, a: number): SeasonStat => ({ id: `s_${playerId}`, season: '2019-20', playerId, gp: 10, g, a });
const legacy = [st('close', 200, 88), st('far', 50, 50), st('done', 300, 230), st('old', 150, 145)];
// within 25 points of the next club, active players only, closest first
assert.deepEqual(milestoneWatch(players, [], legacy, clubs).map((m) => [m.player.id, m.points, m.club, m.toGo]), [['close', 288, 300, 12]]);
// nothing imported yet: totals would be wrong, so nothing shows
assert.deepEqual(milestoneWatch(players, [], [], clubs), []);
console.log('ok');
