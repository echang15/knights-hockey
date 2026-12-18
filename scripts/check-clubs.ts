// Checks for the goal-club banner helpers in shared/honors.ts.
// Run: npx -w infra tsx ../scripts/check-clubs.ts
import assert from 'node:assert/strict';
import { clubNumber, styleFor } from '../shared/honors';

assert.equal(styleFor("Knight's 300 Club"), 'clubs');
assert.equal(styleFor("Knight's 500 Club"), 'clubs');
assert.equal(styleFor('C1 Division Champions'), 'banners');
assert.equal(clubNumber("Knight's 400 Club"), '400');
assert.equal(clubNumber('1,000 Point Club'), '1,000');
assert.equal(clubNumber('Clubhouse Heroes'), undefined);
console.log('ok');
