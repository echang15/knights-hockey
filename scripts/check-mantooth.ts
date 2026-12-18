// Checks for the Mantooth award helpers in shared/honors.ts.
// Run: npx -w infra tsx ../scripts/check-mantooth.ts
import assert from 'node:assert/strict';
import { keepLinks, mantoothWins, winnerPlayer } from '../shared/honors';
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

console.log('ok');
