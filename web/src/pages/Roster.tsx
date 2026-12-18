import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { Avatar } from '../components/Avatar';

/** Large headshot at the top of a roster card; players without one get a same-size placeholder so cards line up. */
function Photo({ p }: { p: Parameters<typeof Avatar>[0]['player'] }) {
  return p.photoUrl
    ? <img className="roster-photo" src={p.photoUrl} alt={p.name} loading="lazy" />
    : <div className="roster-photo ph" aria-hidden><img src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} /></div>;
}

const groups = [['F', 'Forwards'], ['D', 'Defense'], ['G', 'Goalies']] as const;
export default function Roster() {
  const { data } = useData();
  const active = data!.players.filter((p) => !p.retired);
  const retired = data!.players.filter((p) => p.retired);
  const hof = data!.players.filter((p) => p.hof).length;
  return (
    <>
      <h1 className="page">Roster</h1>
      {active.length === 0 && <p className="muted">No players yet — add them in Admin.</p>}
      {groups.map(([pos, label]) => {
        const ps = active.filter((p) => p.position === pos);
        return ps.length ? (
          <section key={pos}><h3 className="sect">{label}</h3>
            <div className="cards">{ps.map((p) => (
              <Link key={p.id} to={`/player/${p.id}`} className="card player"><Photo p={p} /><span className="num">{p.number}</span><b>{p.name}</b><small>{p.position}{p.shoots ? ` · Shoots ${p.shoots}` : ''}{p.grade ? ` · ${p.grade}` : ''}</small></Link>
            ))}</div></section>
        ) : null;
      })}
      {(retired.length > 0 || hof > 0) && (
        <div className="teasers">
          {retired.length > 0 && <Link to="/alumni" className="card hof-teaser">
            <span><p className="eyebrow dark">Retired players</p><b>Alumni</b><small>{retired.length} alumni · career stats by class</small></span><span className="go">View →</span>
          </Link>}
          {hof > 0 && <Link to="/hall-of-fame" className="card hof-teaser gold">
            <span><p className="eyebrow dark">Honored</p><b>Hall of Fame</b><small>{hof} inductee{hof === 1 ? '' : 's'}</small></span><span className="go">View →</span>
          </Link>}
        </div>
      )}
    </>
  );
}
