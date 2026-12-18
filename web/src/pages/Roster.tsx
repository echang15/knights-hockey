import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Player } from '../../../shared/types';
import { useData } from '../DataContext';
import { CaptainBadge, Headshot, MantoothStar, posLabel, weightNum } from '../components/playerBits';
import { sitePhoto } from '../photos';
import { MotionStrip } from '../components/MotionStrip';
import { HypeModal, ROSTER_INTRO } from '../components/HypeVideo';

/** Large photo at the top of a roster card; players without one get a same-size placeholder so cards line up. */
function Photo({ p }: { p: Player }) {
  return p.photoUrl
    ? <img className="roster-photo" src={p.photoUrl} alt={p.name} loading="lazy" />
    : <div className="roster-photo ph" aria-hidden><img src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} /></div>;
}

/** League-style roster table; `alumni` adds a retired-year column. */
export function RosterTable({ ps, alumni }: { ps: Player[]; alumni?: boolean }) {
  const nav = useNavigate();
  return (
    <div className="scroll roster-scroll"><table className="roster-table">
      <thead><tr><th className="l player-col">Player</th><th>#</th><th>Pos</th><th>Sh</th><th>Ht</th><th>Wt</th><th className="l">Hometown</th>{alumni && <th>Retired</th>}</tr></thead>
      <tbody>{ps.map((p) => (
        <tr key={p.id} onClick={() => nav(`/player/${p.id}`)}>
          <td className="l player-col"><Link to={`/player/${p.id}`} className="roster-name"><Headshot p={p} /><span>{p.name}</span><CaptainBadge p={p} /><MantoothStar p={p} /></Link></td>
          <td className="num-col">{p.number || '–'}</td><td>{posLabel(p)}</td><td>{p.shoots ?? '–'}</td><td className="nowrap">{p.height ?? '–'}</td><td>{weightNum(p.weight) || '–'}</td><td className="l">{p.hometown ?? '–'}</td>{alumni && <td>{p.retiredYear ?? '–'}</td>}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

const groups = [['F', 'Forwards'], ['D', 'Defensemen'], ['G', 'Goalies']] as const;
const POS_TITLE = { F: 'Forward', D: 'Defense', G: 'Goaltender' } as const;

export default function Roster() {
  const { data } = useData();
  const [view, setView] = useState<'list' | 'cards'>(() => (localStorage.getItem('rosterView') as 'cards') ?? 'cards');
  const [intro, setIntro] = useState(false);
  const pick = (v: typeof view) => { setView(v); localStorage.setItem('rosterView', v); };
  const active = data!.players.filter((p) => !p.retired).sort((a, b) => a.number - b.number);
  const retired = data!.players.filter((p) => p.retired);
  const hof = data!.players.filter((p) => p.hof).length;
  const caps = active.filter((p) => p.captain).sort((a, b) => (a.captain === 'C' ? -1 : b.captain === 'C' ? 1 : a.number - b.number));
  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('roster', '55% 62%')}>Roster</h1>
      {active.length === 0 ? <p className="muted">No players yet — add them in Admin.</p> : (
        <div className="roster-bar">
          <span className="muted"><b>{active.length}</b> players</span>
          <span className="seg">{(['list', 'cards'] as const).map((v) => <button key={v} className={view === v ? 'on' : ''} onClick={() => pick(v)}>{v === 'list' ? 'List' : 'Cards'}</button>)}</span>
        </div>
      )}
      {caps.length > 0 && (
        <section className="leaders-row" aria-label="Team captains">
          {caps.map((p) => (
            <Link key={p.id} to={`/player/${p.id}`} className={`leader-card-cap ${p.captain === 'C' ? 'is-c' : 'is-a'}`}>
              <span className="cap-photo">{p.photoUrl ? <img src={p.photoUrl} alt="" loading="lazy" /> : <span className="cap-num-ph">{p.number}</span>}<span className="cap-badge">{p.captain}</span></span>
              <span className="cap-body">
                <small className="cap-role">{p.captain === 'C' ? 'Captain' : 'Alternate captain'}</small>
                <b className="cap-name">{p.name}</b>
                <span className="cap-meta"><b>#{p.number}</b> · {POS_TITLE[p.position]}</span>
              </span>
            </Link>
          ))}
        </section>
      )}
      {active.length > 0 && (
        <button type="button" className="intro-feature" onClick={() => setIntro(true)} style={{ backgroundImage: `url(${ROSTER_INTRO.poster})` }}>
          <span className="intro-copy"><span className="eyebrow">Player intros</span><b>Meet the {active.length} Knights</b><small>Arena-style roster intro · 1:12 · sound on</small></span>
          <span className="intro-play" aria-hidden>▶</span>
        </button>
      )}
      {intro && <HypeModal onClose={() => setIntro(false)} src={ROSTER_INTRO.full} poster={ROSTER_INTRO.poster} label="Knights roster intro video" />}
      {groups.map(([pos, label]) => {
        const ps = active.filter((p) => p.position === pos);
        return ps.length ? (
          <section key={pos}><h3 className="sect">{label}</h3>
            {view === 'list' ? <RosterTable ps={ps} /> : (
              <div className="cards">{ps.map((p) => (
                <Link key={p.id} to={`/player/${p.id}`} className="card player"><Photo p={p} /><span className="num">{p.number}</span><b>{p.name} <CaptainBadge p={p} /><MantoothStar p={p} /></b><small>{posLabel(p)}{p.shoots ? ` · Shoots ${p.shoots}` : ''}{p.height ? ` · ${p.height}` : ''}</small></Link>
              ))}</div>
            )}
          </section>
        ) : null;
      })}
      <MotionStrip clips={['cup-yell', 'cup-beard', 'cup-lift']} eyebrow="2016 champions" title="Everybody gets a turn" />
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
