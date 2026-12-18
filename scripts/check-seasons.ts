// Checks for shared/seasons.ts. Run: npx -w infra tsx ../scripts/check-seasons.ts
import assert from 'node:assert/strict';
import { currentSeasonName, seasonFor, seasonOrder, seasonStatus } from '../shared/seasons';
import type { Season } from '../shared/types';

const FALL = "Fall '26 / Winter '27";
const S1: Season = { id: 's1', name: FALL, start: '2026-10-01' };
const S2: Season = { id: 's2', name: 'Spring 2027', start: '2027-04-01' };

// games fall in by date; the start day belongs to the new season; before the first season: calendar label
assert.equal(seasonFor('2026-10-08T21:00', [S1, S2]), FALL);
assert.equal(seasonFor('2027-04-01T19:00', [S1, S2]), 'Spring 2027');
assert.equal(seasonFor('2027-03-31T22:00', [S2, S1]), FALL); // order of the list doesn't matter
assert.equal(seasonFor('2026-09-30T20:00', [S1, S2]), '2026-27');
assert.equal(seasonFor('2026-11-01', []), '2026-27');
// renaming keeps the games (matched by date)
assert.equal(seasonFor('2026-10-08T21:00', [{ ...S1, name: 'Fall/Winter' }, S2]), 'Fall/Winter');
// deleting a season moves its games to the one before
assert.equal(seasonFor('2027-04-01T19:00', [S1]), FALL);

// current: latest season that has started; an upcoming one waits for its date
assert.equal(currentSeasonName([S1, S2], '2026-12-18', []), FALL);
assert.equal(currentSeasonName([S1, S2], '2027-04-02', []), 'Spring 2027');
assert.equal(currentSeasonName([], '2026-12-18', [{ date: '2027-03-07T20:00' }]), '2026-27');
assert.equal(currentSeasonName([S2], '2026-12-18', [{ date: '2026-12-17T20:55' }]), '2026-27'); // nothing started yet: old rule

assert.equal(seasonStatus(S2, [S1, S2], '2026-12-18'), 'upcoming');
assert.equal(seasonStatus(S1, [S1, S2], '2026-12-18'), 'current');
assert.equal(seasonStatus(S1, [S1, S2], '2027-05-01'), 'past');

// pickers: newest first by start date; calendar labels by year; anything else last
assert.deepEqual(seasonOrder(['2019-20', FALL, 'Spring 2027', 'Old text'], [S2, S1]), ['Spring 2027', FALL, '2019-20', 'Old text']);
assert.deepEqual(seasonOrder(['2026-27', FALL], [S1]), [FALL, '2026-27']); // Oct 1 2026 start sorts after the Aug 1 2026 calendar label
console.log('ok');
