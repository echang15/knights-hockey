// Where the Knights play: turns a game's short location ("UD Gold", "UD Rust") into the rink's full details.

export interface Venue { id: string; name: string; rink: string; address: string }

/** Both University of Delaware rinks share the ice arena complex on South College Avenue. */
const ADDRESS = '549 S College Ave, Newark, DE 19716';
const VENUES: (Venue & { match: RegExp })[] = [
  { id: 'gold', name: 'UD Gold Ice Arena', rink: 'Gold rink', address: ADDRESS, match: /^(ud\s+)?gold(\s+(rink|arena|ice arena))?$/i },
  { id: 'rust', name: 'Fred Rust Ice Arena', rink: 'Rust rink', address: ADDRESS, match: /^(ud\s+|fred\s+)?rust(\s+(rink|arena|ice arena))?$/i },
];

/** The venue a game's location names, or undefined for anywhere else (shown as typed). */
export function venueFor(location?: string): Venue | undefined {
  const s = (location ?? '').trim().replace(/\s+/g, ' ');
  const v = VENUES.find((x) => x.match.test(s));
  return v && { id: v.id, name: v.name, rink: v.rink, address: v.address };
}

/** Turn-by-turn links. Google and Apple search the arena by name and address; Waze does best with the street address. */
export function directionsLinks(v: Venue) {
  const dest = encodeURIComponent(`${v.name}, ${v.address}`);
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${dest}`,
    apple: `https://maps.apple.com/?daddr=${dest}`,
    waze: `https://waze.com/ul?q=${encodeURIComponent(v.address)}&navigate=yes`,
  };
}

/** One-line location for calendars and emails: "Fred Rust Ice Arena (Rust rink), 549 S College Ave, …", or the text as typed. */
export function locationLine(location?: string): string {
  const v = venueFor(location);
  return v ? `${v.name} (${v.rink}), ${v.address}` : (location ?? '');
}
