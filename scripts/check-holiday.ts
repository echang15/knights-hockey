// The header Santa hat shows Dec 1 through Jan 1. Run: npx -w infra tsx ../scripts/check-holiday.ts
import assert from 'node:assert/strict';
import { isHolidaySeason } from '../web/src/components/Crest';
const on = (s: string) => isHolidaySeason(new Date(`${s}T12:00`));
assert.equal(on('2026-11-30'), false);
assert.equal(on('2026-12-01'), true);
assert.equal(on('2026-12-18'), true);
assert.equal(on('2026-12-31'), true);
assert.equal(on('2027-01-01'), true);
assert.equal(on('2027-01-02'), false);
assert.equal(on('2027-07-04'), false);
console.log('ok');
