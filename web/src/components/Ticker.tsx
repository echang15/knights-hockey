import { Link } from 'react-router-dom';
import type { Game } from '../../../shared/types';
import { finals, fmtDate, fmtTime, resultOf } from '../stats';
import { TEAM } from '../config';
import { useData } from '../DataContext';
import { opponentOf } from '../../../shared/teams';

export function Ticker({ games }: { games: Game[] }) {
  const teams = useData().data?.teams ?? [];
  const past = finals(games).slice(-4);
  const next = games.filter((g) => g.status === 'scheduled').slice(0, 3);
  const shown = [...past, ...next];
  if (!shown.length) return null;
  return (
    <div className="ticker"><span className="tick-label">Scores</span>
      {shown.map((g) => {
        const r = resultOf(g);
        return (
          <Link key={g.id} to={`/game/${g.id}`} className="tick">
            <small>{g.playoff && <b className="tick-playoff">PLAYOFFS · </b>}{r ? `Final${r.suffix}` : `${fmtDate(g.date)} · ${fmtTime(g.date)}`}</small>
            <span className={`tt ${r ? (r.win ? 'won' : 'lost') : ''}`}><i>{TEAM.name}</i><b>{r ? g.ourScore : ''}</b></span>
            <span className={`tt ${r ? (r.win ? 'lost' : 'won') : ''}`}><i>{opponentOf(g, teams).name}</i><b>{r ? g.theirScore : ''}</b></span>
            {r && <small>{fmtDate(g.date)}</small>}
          </Link>
        );
      })}
    </div>
  );
}
