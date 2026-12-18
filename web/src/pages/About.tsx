import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { HistorySeason, Player } from '../../../shared/types';
import { readResult, recordOf } from '../../../shared/history';
import { useData } from '../DataContext';
import { useAuth } from '../auth';
import { HistoryNav } from '../components/HistoryNav';
import { linkify } from '../components/linkify';
import { sitePhoto } from '../photos';
import { MotionStrip } from '../components/MotionStrip';

const anchor = (s: HistorySeason) => `s-${s.id}`;

function Results({ s }: { s: HistorySeason }) {
  const [all, setAll] = useState(false);
  const LIMIT = 10;
  const rows = all ? s.games : s.games.slice(0, LIMIT);
  const hasDates = s.games.some((g) => g.date);
  return (
    <div className="results">
      <table className="results-table">
        <thead><tr>{hasDates && <th>Date</th>}<th className="time">Time</th><th className="l">Opponent</th><th>Result</th></tr></thead>
        <tbody>{rows.map((g, i) => {
          const r = readResult(g.result);
          return (
            <tr key={i}>
              {hasDates && <td className="nowrap">{g.date}</td>}<td className="nowrap muted time">{g.time}</td><td className="l">{g.opponent}</td>
              <td className="nowrap" title={g.result ? `As recorded: ${g.result}` : undefined}>{r.outcome && <span className={`badge ${r.outcome === 'W' ? 'w' : r.outcome === 'L' ? 'l' : 'x'}`}>{r.outcome}</span>} {r.text}</td>
            </tr>
          );
        })}</tbody>
      </table>
      {s.games.length > LIMIT && <button className="honor-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${s.games.length} games`}</button>}
    </div>
  );
}

function Season({ s, players, flip }: { s: HistorySeason; players: Player[]; flip: boolean }) {
  const rec = recordOf(s.games);
  return (
    <section id={anchor(s)} className={`champ${flip ? ' flip' : ''}`}>
      <div className="champ-photo">
        {s.photoUrl ? <img src={s.photoUrl} alt={s.title} loading="lazy" /> : <div className="champ-nophoto"><img src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} /><small>No team photo</small></div>}
        {s.caption && <p className="champ-caption">{s.caption.split('\n').map((line, i) => <span key={i}>{linkify(line, players)}</span>)}</p>}
      </div>
      <div className="champ-body">
        <p className="eyebrow dark">Champions</p>
        <h2>{s.title.replace(/!+$/, '')}</h2>
        <div className="champ-meta">
          {(rec.w + rec.l + rec.t) > 0 && <span className="champ-rec"><b>{rec.w}-{rec.l}{rec.t ? `-${rec.t}` : ''}</b><small>Record</small></span>}
          {s.subtitle && <span className="champ-final">🏆 {s.subtitle}</span>}
        </div>
        {s.games.length > 0 && <Results s={s} />}
      </div>
    </section>
  );
}

/** The team in its own words (copy approved by the team, Dec 2026). */
function WhoWeAre() {
  return (
    <section className="who-we-are">
      <p className="eyebrow">Who we are</p>
      <h2>Friends first. Then hockey. Then beers.</h2>
      <p className="lead">The Knights are a bunch of friends who happen to play hockey together, and then go have a beer together. We rose from the ashes of another team well over a decade ago, and the core of that group never left.</p>
      <p>Somewhere along the way it stopped being a beer league team and became something closer to family. We’ve stood up at each other’s weddings, celebrated the big moments off the ice, and shown up for each other when it counted.</p>
      <p>We’ll battle for every puck, and we’ve hung a few banners along the way. But most nights, the score is the least important thing that happens at the rink. We care more about the people than the scoreboard, and the post-game is non-negotiable.</p>
    </section>
  );
}

export default function About() {
  const { data } = useData();
  const { isAdmin } = useAuth();
  const { history, players } = data!;
  const totals = history.reduce((t, s) => { const r = recordOf(s.games); return { w: t.w + r.w, l: t.l + r.l }; }, { w: 0, l: 0 });
  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('about', '50% 45%')}>About the Knights</h1>
      <HistoryNav />
      <WhoWeAre />
      {history.length === 0 ? (
        <p className="muted">Nothing here yet.{isAdmin && <> Add championship seasons in <Link to="/admin" className="inline">Admin → about</Link>.</>}</p>
      ) : (
        <>
          <div className="tiles honor-tiles">
            <div className="tile"><small>Championship seasons</small><b>{history.length}</b></div>
            <div className="tile"><small>Record in those seasons</small><b>{totals.w}-{totals.l}</b></div>
            <div className="tile"><small>First title</small><b>{(/\d{4}/.exec(history[0].title) ?? [''])[0]}</b></div>
          </div>
          <MotionStrip clips={['cup-captain', 'cup-roar', 'cup-overhead']} eyebrow="April 6, 2016" title="Championship night" />
          <nav className="jump">{history.map((s) => <a key={s.id} href={`#${anchor(s)}`}>{s.title.replace(/\s*Champions!?.*$/i, '').replace(/ Season$/i, '')}</a>)}</nav>
          {history.map((s, i) => <Season key={s.id} s={s} players={players} flip={i % 2 === 1} />)}
          <p className="muted small-note">Scores show the Knights’ score first; hover a result to see it as originally recorded.</p>
        </>
      )}
    </>
  );
}
