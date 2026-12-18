// Checks activeFirst in shared/roster.ts. Run: npx -w infra tsx ../scripts/check-roster-order.ts
import assert from 'node:assert/strict';
import { activeFirst } from '../shared/roster';
import type { Player } from '../shared/types';

const pl = (id: string, number: number, retired?: boolean): Player => ({ id, name: id, number, position: 'F', retired });
// input arrives in jersey-number order; active players come first, each group keeps that order
const out = activeFirst([pl('a', 2, true), pl('b', 4), pl('c', 7, true), pl('d', 9), pl('e', 12)]);
assert.deepEqual(out.map((p) => p.id), ['b', 'd', 'e', 'a', 'c']);
console.log('ok');
