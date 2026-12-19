import { useState, type MouseEvent } from 'react';
import type { Game } from '../../../shared/types';
import { gameIcs, icsFileName } from '../../../shared/ics';
import { directionsLinks, venueFor } from '../../../shared/venues';

const TicketIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.2a2.8 2.8 0 0 0 0 5.6V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.2a2.8 2.8 0 0 0 0-5.6V7Zm11 .5v2h1.6v-2H14Zm0 3.5v2h1.6v-2H14Zm0 3.5v2h1.6v-2H14Z" /></svg>
);
const CalIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V2ZM5 9v10h14V9H5Zm2 2h4v4H7v-4Z" /></svg>
);

export const PinIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" /></svg>
);

/** Don't let a click here also follow the schedule row's link. */
const own = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };

/** Tickets (a joke: beer league, no box office), an .ics download and directions to the rink, for scheduled games. */
export function GameActions({ g, opponent, labels = false }: { g: Game; opponent: string; labels?: boolean }) {
  const [soldOut, setSoldOut] = useState(false);
  if (g.status !== 'scheduled') return null;
  const tickets = (e: MouseEvent) => { own(e); setSoldOut(true); setTimeout(() => setSoldOut(false), 2600); };
  const calendar = (e: MouseEvent) => {
    own(e);
    const url = URL.createObjectURL(new Blob([gameIcs(g, opponent)], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: icsFileName(g, opponent) });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const venue = venueFor(g.location);
  const directions = (e: MouseEvent) => { own(e); if (venue) window.open(directionsLinks(venue).google, '_blank', 'noopener'); };
  return (
    <span className={`game-actions${labels ? ' labeled' : ''}`}>
      <button type="button" className={`ga-btn tickets${soldOut ? ' sold' : ''}`} onClick={tickets} title="Buy tickets" aria-label="Buy tickets">
        <TicketIcon />{soldOut ? <span>{labels ? 'Sold out. Try the parking lot.' : 'Sold out!'}</span> : labels && <span>Tickets</span>}
      </button>
      <button type="button" className="ga-btn" onClick={calendar} title="Add to calendar (.ics)" aria-label="Add to calendar">
        <CalIcon />{labels && <span>Add to calendar</span>}
      </button>
      {venue && !labels && (
        <button type="button" className="ga-btn" onClick={directions} title={`Directions to ${venue.name}`} aria-label={`Directions to ${venue.name}`}><PinIcon /></button>
      )}
    </span>
  );
}
