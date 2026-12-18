import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { HistoryNav } from '../components/HistoryNav';
import { useAuth } from '../auth';
import { LegacyCard } from '../components/PlayerCard';
import { byClass } from '../stats';
import { sitePhoto } from '../photos';
import { pageText, paragraphs } from '../../../shared/content';

/** The introduction: what the Hall of Fame means (editable in Admin → about). */
function HofIntro() {
  const t = pageText('hall-of-fame-intro', useData().data!.content);
  const [lead, ...rest] = paragraphs(t.body);
  return (
    <section className="hof-intro-panel">
      <img src="/logo.png" alt="" className="hof-intro-crest" aria-hidden />
      <p className="eyebrow">Knights Hall of Fame</p>
      {t.title && <h2>{t.title}</h2>}
      <div className="hof-intro-rule" aria-hidden><span /><b>★</b><span /></div>
      {lead && <p className="lead">{lead}</p>}
      {rest.map((p, i) => <p key={i}>{p}</p>)}
    </section>
  );
}

/** Players an admin has inducted (Admin → players → Hall of Fame), grouped by induction class. */
export default function HallOfFame() {
  const { data } = useData();
  const { isAdmin } = useAuth();
  const inductees = data!.players.filter((p) => p.hof);
  return (
    <>
      <h1 className="page hof-page has-photo" style={sitePhoto('hall-of-fame', '88% 22%', '150%')}>Hall of Fame</h1>
      <HistoryNav />
      <HofIntro />
      {inductees.length === 0 ? (
        <div className="card hof-empty">
          <p className="eyebrow dark">Coming soon</p>
          <h2>The first class hasn’t been inducted yet</h2>
          <p className="muted">{isAdmin ? 'Induct a player in Admin → players → Edit → “Hall of Fame”.' : 'Check back soon.'} Meanwhile, meet our <Link to="/alumni" className="inline">alumni</Link>.</p>
        </div>
      ) : (
        <>
          <p className="hof-intro">The players who defined the program: <b>{inductees.length}</b> inductee{inductees.length === 1 ? '' : 's'}. See every retired player on the <Link to="/alumni" className="inline">Alumni</Link> page.</p>
          {byClass(inductees, (p) => p.hofYear).map(([year, ps]) => (
            <section key={year || 'unknown'}>
              <h3 className="sect">{year ? `${year} inductees` : 'Inductees'}</h3>
              <div className="hof-grid">{ps.map((p) => <LegacyCard key={p.id} p={p} citation />)}</div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
