import { Link } from 'react-router-dom';
import type { Player } from '../../../shared/types';
import { useData } from '../DataContext';
import { careerSummary } from '../stats';

const POS = { F: 'Forward', D: 'Defense', G: 'Goalie' } as const;

/** Alumni / Hall of Fame card: photo with jersey-number watermark, years with the team, career line. */
export function LegacyCard({ p, citation, showHofTag }: { p: Player; citation?: boolean; showHofTag?: boolean }) {
  const { data } = useData();
  const { seasons, span, line } = careerSummary(p, data!.games, data!.seasonStats);
  return (
    <Link to={`/player/${p.id}`} className={`card hof-card${citation ? ' inductee' : ''}`}>
      <div className="hof-photo" data-num={p.number || ''}>
        {p.photoUrl ? <img src={p.photoUrl} alt={p.name} loading="lazy" /> : <img className="ph" src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
        {showHofTag && p.hof && <span className="hof-ribbon">Hall of Fame</span>}
      </div>
      <div className="hof-body">
        <small className="hof-meta">{p.number ? `#${p.number} · ` : ''}{POS[p.position]}</small>
        <b className="hof-name">{p.name}</b>
        {span && <small className="muted">{seasons.length} season{seasons.length === 1 ? '' : 's'} · {span}</small>}
        {citation && p.hofCitation && <p className="hof-cite">“{p.hofCitation}”</p>}
        {line.length > 0 && <div className="hof-stats">{line.map(([k, v]) => <span key={k}><b>{v}</b><small>{k}</small></span>)}</div>}
      </div>
    </Link>
  );
}
