// Checks api/src/digest.ts (who gets the captain email, when). Run: npx -w infra tsx ../scripts/check-digest-send.ts
import assert from 'node:assert/strict';
import { sendGameDayDigest, type Mailer } from '../api/src/digest';
import { linkId } from '../api/src/links';
import type { Collection } from '../shared/types';

const db: Record<string, any[]> = {
  players: [{ id: 'c', name: 'Cap', number: 12, position: 'F', captain: 'C' }, { id: 'a1', name: 'Alt One', number: 4, position: 'F', captain: 'A' },
    { id: 'a2', name: 'Alt Two', number: 18, position: 'D', captain: 'A' }, { id: 'p', name: 'Plain', number: 9, position: 'F' },
    { id: 'oldc', name: 'Old Cap', number: 3, position: 'F', captain: 'C', retired: true }],
  links: [['cap@x.com', 'c'], ['alt1@x.com', 'a1'], ['plain@x.com', 'p'], ['old@x.com', 'oldc']].map(([email, playerId]) => ({ id: linkId(email), email, playerId })),
  games: [{ id: 'g1', date: '2026-12-17T20:55', opponent: 'Blue Wings', location: 'UD Rust', status: 'scheduled' }],
  checkins: [], teams: [],
};
const store = { async list(c: Collection) { return db[c] ?? []; } } as any;
const sent: string[] = [];
const mailer: Mailer = { async send(to) { if (to === 'alt1@x.com') throw new Error('not verified'); sent.push(to); } };
const nine = new Date('2026-12-17T14:00:00Z'), ten = new Date('2026-12-17T15:00:00Z'), nextDay = new Date('2026-12-18T14:00:00Z');

(async () => {
  // 9 AM New York on a game day: the linked, active captain and alternates (a2 has no account; oldc is retired; p isn't a captain)
  const r = await sendGameDayDigest({ store, mailer, now: nine, site: 'https://x' });
  assert.deepEqual(sent, ['cap@x.com']);
  assert.deepEqual(r.failed, ['alt1@x.com']); // one bad address doesn't stop the rest
  assert.deepEqual(r.unlinked, ['Alt Two']);
  assert.ok(r.subject?.startsWith('Game day: Knights vs Blue Wings'));
  // any other hour does nothing (the scheduler checks hourly around 9 AM, across daylight saving) …
  sent.length = 0;
  assert.equal((await sendGameDayDigest({ store, mailer, now: ten, site: 'https://x' })).skipped, 'not 9 AM in New York');
  assert.deepEqual(sent, []);
  // … unless an admin presses "send now"
  await sendGameDayDigest({ store, mailer, now: ten, site: 'https://x', force: true });
  assert.deepEqual(sent, ['cap@x.com']);
  // no game that day: nothing sent
  sent.length = 0;
  assert.equal((await sendGameDayDigest({ store, mailer, now: nextDay, site: 'https://x' })).skipped, 'no game today');
  assert.deepEqual(sent, []);
  console.log('ok');
})();
