// Checks that signed-in players can edit only their own photo and bio. Run: npx -w infra tsx ../scripts/check-profile.ts
import assert from 'node:assert/strict';
import { route, type Ctx } from '../api/src/router';
import { linkId } from '../api/src/links';
import type { Collection } from '../shared/types';

// in-memory store and photo store
const db: Record<string, { id: string }[]> = {};
const store = {
  async list(c: Collection) { return (db[c] ?? []) as any[]; },
  async put(c: Collection, x: { id: string }) { db[c] = [...(db[c] ?? []).filter((y) => y.id !== x.id), x]; },
  async putMany(c: Collection, xs: { id: string }[]) { for (const x of xs) await this.put(c, x); },
  async remove(c: Collection, id: string) { db[c] = (db[c] ?? []).filter((y) => y.id !== id); },
};
const photos = { stored: [] as string[], async put(k: string) { this.stored.push(k); }, async uploadUrl() { return ''; } };
db.players = [{ id: 'me1', name: 'Me', number: 9, position: 'F', bio: 'old' } as any, { id: 'other', name: 'Other', number: 7, position: 'D' } as any];
db.links = [{ id: linkId('me@x.com'), email: 'me@x.com', playerId: 'me1' } as any];
const ctx = (caller: Ctx['caller'], email?: string): Ctx => ({ store: store as any, photos: photos as any, gallery: {} as any, members: {} as any, caller, email });
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]).toString('base64');
const player = (id: string) => db.players.find((p) => p.id === id) as any;

(async () => {
  // own photo upload is allowed; someone else's is not
  const up = await route('PUT', '/api/photos/me1', { image: jpeg }, ctx('player', 'me@x.com'));
  assert.equal(up.status, 200);
  assert.equal((await route('PUT', '/api/photos/other', { image: jpeg }, ctx('player', 'me@x.com'))).status, 403);
  assert.equal((await route('PUT', '/api/photos/me1', { image: jpeg }, ctx('player', 'nolink@x.com'))).status, 403);
  // own profile: bio and photo only
  const url = (up.body as any).url;
  assert.equal((await route('PUT', '/api/me/profile', { bio: 'New bio', photoUrl: url, number: 99, name: 'Hacker' }, ctx('player', 'me@x.com'))).status, 200);
  assert.deepEqual([player('me1').bio, player('me1').photoUrl, player('me1').number, player('me1').name], ['New bio', url, 9, 'Me']);
  // can clear the bio; can't point at someone else's photo; can't edit without a linked player
  assert.equal((await route('PUT', '/api/me/profile', { bio: '' }, ctx('player', 'me@x.com'))).status, 200);
  assert.equal(player('me1').bio, undefined);
  assert.equal((await route('PUT', '/api/me/profile', { photoUrl: '/photos/other-abc.jpg' }, ctx('player', 'me@x.com'))).status, 400);
  assert.equal((await route('PUT', '/api/me/profile', { bio: 'x'.repeat(2001) }, ctx('player', 'me@x.com'))).status, 400);
  assert.equal((await route('PUT', '/api/me/profile', { bio: 'hi' }, ctx('player', 'nolink@x.com'))).status, 403);
  assert.equal((await route('PUT', '/api/me/profile', { bio: 'hi' }, ctx('guest'))).status, 401); // signed out: sign in first
  // the other player is untouched
  assert.equal(player('other').bio, undefined);
  console.log('ok');
})();
