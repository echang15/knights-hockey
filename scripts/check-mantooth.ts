// Checks for the Mantooth award helpers in shared/honors.ts.
// Run: npx -w infra tsx ../scripts/check-mantooth.ts
import assert from 'node:assert/strict';
import { awardMantooth, keepLinks, mantoothWins, removeMantooth, winnerPlayer, MANTOOTH_TITLE } from '../shared/honors';
import type { HonorSection } from '../shared/types';

const P = [
  { id: 'rr', name: 'Rob Riedel' }, { id: 'jb', name: 'Jeff Bell' }, { id: 'jt', name: 'Jeff Tagle' },
  { id: 'jo', name: 'Joe Tagle' }, { id: 'ec', name: 'Eric Chang' },
];

// names with quoted nicknames resolve; a lone last name resolves only when unique
assert.equal(winnerPlayer('"Citizen Rob" Riedel - Spring 2017', P), 'rr');
assert.equal(winnerPlayer('Jeff "Apples and Tape" Bell - Spring 2023', P), 'jb');
assert.equal(winnerPlayer('Jeff "Tagle-O" Tagle - Spring 2016', P), 'jt');
assert.equal(winnerPlayer('Tagle - x', P), undefined);

// a playerId on an entry overrides whatever name its text has; newest first
const section: HonorSection = {
  id: 'm', title: 'The St. Dorothy Mantooth Memorial Award', style: 'featured', order: 0,
  entries: [{ year: '2014', text: 'Eric "Chopsticks" Chang - Spring 2014' }, { year: '2019', text: 'Rob Riedel - Spring 2019', playerId: 'ec' }],
};
assert.deepEqual(mantoothWins('ec', [section], P).map((w) => w.year), ['2019', '2014']);
assert.deepEqual(mantoothWins('rr', [section], P), []);
// sections that are not the Mantooth are ignored
assert.deepEqual(mantoothWins('ec', [{ ...section, title: 'Scoring Champions' }], P), []);

// text edits keep links only for unchanged lines
const kept = keepLinks([{ year: '2014', text: 'A', playerId: 'x' }], [{ year: '2014', text: 'A' }, { year: '2014', text: 'A edited' }]);
assert.equal(kept[0].playerId, 'x');
assert.equal(kept[1].playerId, undefined);
// a fix to the season part keeps the link; a different name does not
const fixed = keepLinks([{ year: '2025', text: 'Chopper - Spring 2025', playerId: 'x' }], [{ year: '2025', text: 'Chopper - Spring 2025 / Fall 25' }]);
assert.equal(fixed[0].playerId, 'x');
const renamed = keepLinks([{ year: '2025', text: 'Chopper - Spring 2025', playerId: 'x' }], [{ year: '2025', text: 'Someone Else - Spring 2025' }]);
assert.equal(renamed[0].playerId, undefined);

// awarding: goes into the Mantooth section, newest year first, new line first within its year
const other: HonorSection = { id: 'o', title: 'Scoring Champions', style: 'list', order: 3, entries: [] };
const a1 = awardMantooth([other, section], { year: '2025', text: 'Dan Meany - Spring 2025', playerId: 'dm' });
assert.equal(a1.id, 'm');
assert.deepEqual(a1.entries.map((e) => e.year), ['2025', '2019', '2014']);
const a2 = awardMantooth([section], { year: '2014', text: 'New - x', playerId: 'nw' });
assert.deepEqual(a2.entries.map((e) => e.playerId ?? e.text), ['ec', 'nw', 'Eric "Chopsticks" Chang - Spring 2014']);
assert.equal(section.entries.length, 2); // input not mutated
// no Mantooth section yet: create a featured one at the top of the Honors page
const a3 = awardMantooth([other], { year: '2025', text: 'Dan Meany - Spring 2025', playerId: 'dm' });
assert.equal(a3.title, MANTOOTH_TITLE);
assert.equal(a3.style, 'featured');
assert.ok(a3.order < other.order);
assert.equal(a3.entries.length, 1);

// removing: exactly that line
const r = removeMantooth(section, section.entries[1]);
assert.deepEqual(r.entries.map((e) => e.year), ['2014']);

console.log('ok');
