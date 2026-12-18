// Checks for shared/teams.ts. Run: npx -w infra tsx ../scripts/check-teams.ts
import assert from 'node:assert/strict';
import { linkByName, opponentOf, teamsFromSchedule } from '../shared/teams';
import type { Game, Team } from '../shared/types';

const teams: Team[] = [{ id: 't1', name: 'Blue Wings', logoUrl: '/photos/t1-x.jpg' }, { id: 't2', name: 'Clams' }];
const g = (opponent: string, opponentId?: string): Game => ({ id: 'g', date: '2026-12-01T20:00', opponent, opponentId, location: '', status: 'scheduled' });

// by id first: a renamed team shows its new name on old games
assert.deepEqual(opponentOf(g('Old Name', 't1'), teams), { name: 'Blue Wings', logoUrl: '/photos/t1-x.jpg', teamId: 't1' });
// no id: matched by name, ignoring case and spacing
assert.deepEqual(opponentOf(g('  blue   wings '), teams), { name: 'Blue Wings', logoUrl: '/photos/t1-x.jpg', teamId: 't1' });
// unknown team (or deleted): the game's own text
assert.deepEqual(opponentOf(g('Zombies', 'gone'), teams), { name: 'Zombies' });

// one team per distinct opponent not already listed, sorted by name
assert.deepEqual(teamsFromSchedule([g('Zombies'), g('clams'), g('Apes'), g('zombies '), g('Blue Wings', 't1')], teams), ['Apes', 'Zombies']);
// before a rename: games matched to the team only by name get its id, so they follow the new name
const toLink = linkByName([g('blue wings'), g('Blue Wings', 't1'), g('Clams'), g('Zombies')], teams, 't1');
assert.deepEqual(toLink.map((x) => [x.opponent, x.opponentId]), [['blue wings', 't1']]);
console.log('ok');
