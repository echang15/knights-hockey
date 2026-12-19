// Rink details for game locations. Run: npx -w infra tsx ../scripts/check-venues.ts
import assert from 'node:assert/strict';
import { venueFor, directionsLinks, locationLine } from '../shared/venues';
import { gameIcs } from '../shared/ics';

const gold = venueFor('UD Gold')!, rust = venueFor('ud rust')!;
assert.equal(gold.name, 'UD Gold Ice Arena'); assert.equal(gold.rink, 'Gold rink');
assert.equal(rust.name, 'Fred Rust Ice Arena'); assert.equal(rust.rink, 'Rust rink');
assert.equal(gold.address, '549 S College Ave, Newark, DE 19716');
assert.equal(rust.address, gold.address); // same complex
for (const s of ['UD Gold', ' ud gold ', 'Gold', 'UD Gold Rink', 'UD Gold Ice Arena']) assert.equal(venueFor(s)?.id, 'gold', s);
for (const s of ['UD Rust', 'Rust', 'Fred Rust', 'Fred Rust Ice Arena', 'UD Rust rink']) assert.equal(venueFor(s)?.id, 'rust', s);
for (const s of ['', undefined, 'Pond', 'UD Gold, Newark; DE', 'Goldey Beacom']) assert.equal(venueFor(s), undefined, String(s));

const d = directionsLinks(rust);
assert.equal(d.google, 'https://www.google.com/maps/dir/?api=1&destination=Fred%20Rust%20Ice%20Arena%2C%20549%20S%20College%20Ave%2C%20Newark%2C%20DE%2019716');
assert.equal(d.apple, 'https://maps.apple.com/?daddr=Fred%20Rust%20Ice%20Arena%2C%20549%20S%20College%20Ave%2C%20Newark%2C%20DE%2019716');
assert.equal(d.waze, 'https://waze.com/ul?q=549%20S%20College%20Ave%2C%20Newark%2C%20DE%2019716&navigate=yes');

// one-line form for calendars and emails; unknown places pass through
assert.equal(locationLine('UD Gold'), 'UD Gold Ice Arena (Gold rink), 549 S College Ave, Newark, DE 19716');
assert.equal(locationLine('Pond'), 'Pond');
assert.equal(locationLine(''), '');
const ics = gameIcs({ id: 'g1', date: '2026-12-20T20:55', opponent: 'X', location: 'UD Rust', status: 'scheduled' }, 'X');
assert.ok(ics.includes('LOCATION:Fred Rust Ice Arena (Rust rink)\\, 549 S College Ave\\, Newark\\, DE 19716'), 'calendar gets the full address');
console.log('ok');
