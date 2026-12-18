import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { useAuth } from '../auth';
import { HistoryNav } from '../components/HistoryNav';
import { sitePhoto } from '../photos';
import { Moments } from './Honors';
import { PageIntro } from '../components/PageIntro';

/** The story-card honors sections ("Great Moments in Knight's History"), on their own history tab. */
export default function GreatMoments() {
  const { data } = useData();
  const { isAdmin } = useAuth();
  const sections = data!.honors.filter((s) => s.style === 'moments');
  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('game', '50% 40%')}>Great Moments</h1>
      <HistoryNav />
      <PageIntro id="moments-intro" eyebrow="Great moments" />
      {sections.length === 0 ? (
        <p className="muted">No great moments yet.{isAdmin && <> Add a section with the “Story cards” style in <Link to="/admin" className="inline">Admin → honors</Link>.</>}</p>
      ) : sections.map((s) => (
        <section key={s.id}>
          {sections.length > 1 && <h3 className="sect">{s.title}</h3>}
          {s.note && <p className="muted">{s.note}</p>}
          <Moments s={s} players={data!.players} />
        </section>
      ))}
    </>
  );
}
