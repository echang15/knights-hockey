// Checks the recap-audio upload rules in api/src/router.ts. Run: npx -w infra tsx ../scripts/check-audio.ts
import assert from 'node:assert/strict';
import { audioUploadKey, validate } from '../api/src/router';

const now = Date.UTC(2026, 11, 18);
// accepted types map to an extension; the key ties the file to the game
assert.deepEqual(audioUploadKey('g-2026-12-17', 'audio/mpeg', 3_000_000, now), { key: `audio-g-2026-12-17-${now.toString(36)}.mp3`, type: 'audio/mpeg' });
assert.equal(audioUploadKey('g1', 'audio/x-m4a', 1000, now).key.endsWith('.m4a'), true);
assert.equal(audioUploadKey('g1', 'audio/wav', 4_200_000, now).key.endsWith('.wav'), true);
// rejected: other types, empty, too big (25 MB cap), bad game id
assert.equal(typeof audioUploadKey('g1', 'video/mp4', 1000, now), 'string');
assert.equal(typeof audioUploadKey('g1', 'audio/mpeg', 0, now), 'string');
assert.equal(typeof audioUploadKey('g1', 'audio/mpeg', 25_000_001, now), 'string');
assert.equal(typeof audioUploadKey('../x', 'audio/mpeg', 1000, now), 'string');

// a game may point at an uploaded voiceover (/photos/audio-…) as well as a bundled one (/audio/…)
const game = { id: 'g1', date: '2026-12-17T20:55', opponent: 'X', location: '', status: 'final' };
assert.equal(validate('games', { ...game, recapAudio: `/photos/audio-g1-${now.toString(36)}.wav` }), null);
assert.equal(typeof validate('games', { ...game, recapAudio: '/photos/p1-abc.jpg' }), 'string');
console.log('ok');
