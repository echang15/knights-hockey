import { Link } from 'react-router-dom';
import type { Game } from '../../../shared/types';
import { fmtDate, fmtTime, resultOf, rsvpFor } from '../stats';
import { useData } from '../DataContext';
import { OppBadge, useOpponent } from './OppBadge';
import { GameActions } from './GameActions';

export function GameRow({ g }: { g: Game }) {
  const r = resultOf(g);
  const opp = useOpponent(g);
  const { data } = useData();
  const rsvp = g.status === 'scheduled' && data ? rsvpFor(data.checkins, g.id) : null;
  return (
    <Link to={`/game/${g.id}`} className="game-row">
      <div className="when"><b>{fmtDate(g.date, { month: 'short', day: 'numeric' })}</b><small>{fmtDate(g.date, { weekday: 'short' })} · {fmtTime(g.date)}</small></div>
      <div className="vs"><OppBadge name={opp.name} logoUrl={opp.logoUrl} size={34} /><span className="vs-txt"><b>{opp.name}{g.playoff && <span className="tag playoff-tag">PLAYOFFS</span>}</b><small>{g.location}</small></span></div>
      <div className="res">
        {r ? <><span className={`badge ${r.win ? 'w' : 'l'}`}>{r.label}</span><b>{g.ourScore}–{g.theirScore}{r.suffix}</b></>
          : g.status === 'cancelled' ? <span className="badge x">PPD</span> : <><span className="muted">{rsvp && rsvp.ins.length + rsvp.outs.length > 0 ? `✓ ${rsvp.ins.length} in · ${rsvp.outs.length} out` : 'Upcoming'}</span><GameActions g={g} opponent={opp.name} /></>}
      </div>
    </Link>
  );
}
