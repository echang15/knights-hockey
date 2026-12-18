import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { HonorSection, Player } from '../../../shared/types';
import { useData } from '../DataContext';
import { HistoryNav } from '../components/HistoryNav';
import { useAuth } from '../auth';
import { Crest } from '../components/Crest';
import { linkify } from '../components/linkify';
import { sitePhoto } from '../photos';
import { clubNumber } from '../../../shared/honors';
import { AWARDS, awardTally } from '../../../shared/awards';
import { PageIntro } from '../components/PageIntro';

const anchor = (s: HonorSection) => `h-${s.id}`;

/** "Tim Lagundo - Spring 2024 - Fall '24" -> ["Tim Lagundo", "Spring 2024 - Fall '24"] */
const splitFirst = (t: string) => { const i = t.indexOf(' - '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 3)]; };

/** Championship banners, like the ones hanging in the rafters. */
function Banners({ s }: { s: HonorSection }) {
  return (
    <div className="rafters">{s.entries.map((e, i) => {
      const [, season] = splitFirst(e.text);
      return (
        <div key={i} className="banner">
          <Crest size={54} />
          <b className="banner-year">{e.year}</b>
          <span className="banner-title">{s.title.replace(/\s*champions?$/i, '')}</span>
          <span className="banner-sub">Champions</span>
          {season && <small>{season.replace(/\s*season$/i, '')}</small>}
        </div>
      );
    })}</div>
  );
}

/** Milestone-club banners: one per member, same rafter look as the championships. */
function ClubBanners({ s, players }: { s: HonorSection; players: Player[] }) {
  const num = clubNumber(s.title);
  return (
    <div className="rafters">{s.entries.map((e, i) => {
      const [who, season] = splitFirst(e.text);
      return (
        <div key={i} className="banner club-banner">
          <Crest size={54} />
          {num && <b className="banner-year">{num}</b>}
          <span className="banner-sub">{num ? 'Goal Club' : s.title}</span>
          <span className="banner-title">{linkify(who, players)}</span>
          <small>{[e.year, season.replace(/\s*season$/i, '')].filter(Boolean).join(' · ')}</small>
        </div>
      );
    })}</div>
  );
}

/** The showcase treatment (e.g. the St. Dorothy Mantooth Memorial Award). */
function Featured({ s, players }: { s: HonorSection; players: Player[] }) {
  return (
    <div className="award">
      <div className="award-head"><span className="award-star">★</span><div><p className="eyebrow">Team award</p><h2>{s.title}</h2>{s.note && <p className="award-note">{s.note}</p>}</div></div>
      <div className="award-grid">{s.entries.map((e, i) => {
        const [who, detail] = splitFirst(e.text);
        const nick = /"([^"]+)"/.exec(who);
        return (
          <div key={i} className={`award-card${i === 0 ? ' latest' : ''}`}>
            <span className="award-year">{e.year}</span>
            <b className="award-name">{linkify(who.replace(/\s*"[^"]+"\s*/, ' ').trim() || who, players)}</b>
            {nick && <span className="award-nick">“{nick[1]}”</span>}
            {detail && <small>{detail}</small>}
          </div>
        );
      })}</div>
    </div>
  );
}

/** Story cards: 2025 - "The Drought Ends" - story… - Credit */
export function Moments({ s, players }: { s: HonorSection; players: Player[] }) {
  return (
    <div className="moments">{s.entries.map((e, i) => {
      const t = /^\s*"([^"]+)"\s*-?\s*/.exec(e.text);
      let story = t ? e.text.slice(t[0].length) : e.text;
      let credit = '';
      const c = / - ([^.-]{2,40})$/.exec(story);
      if (c) { credit = c[1].trim(); story = story.slice(0, c.index); }
      return (
        <article key={i} className="card moment">
          <span className="moment-year">{e.year}</span>
          {t && <h4>“{t[1]}”</h4>}
          <p>{linkify(story, players)}</p>
          {credit && <small className="moment-credit">— {linkify(credit, players)}</small>}
        </article>
      );
    })}</div>
  );
}

/** Plain year list; long ones collapse. */
function YearList({ s, players }: { s: HonorSection; players: Player[] }) {
  const [all, setAll] = useState(false);
  const LIMIT = 12;
  const rows = all ? s.entries : s.entries.slice(0, LIMIT);
  return (
    <div className="card flush honor-list">
      {rows.map((e, i) => {
        const [lead, rest] = splitFirst(e.text);
        return <div key={i} className="honor-row"><span className="honor-year">{e.year}</span><span><b>{linkify(lead, players)}</b>{rest && <span className="muted"> · {rest}</span>}</span></div>;
      })}
      {s.entries.length > LIMIT && <button className="honor-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${s.entries.length}`}</button>}
    </div>
  );
}

/** Running tallies of the per-game titles (picked on each game in Admin → games). */
function GameAwards() {
  const { games, players } = useData().data!;
  const boards = AWARDS.map((a) => ({ ...a, rows: awardTally(games, a.key).slice(0, 5) })).filter((b) => b.rows.length);
  if (!boards.length) return null;
  return (
    <section className="award-boards">{boards.map((b) => (
      <div key={b.key} className={`card award-board ${b.key}`}><h3>{b.label}</h3><small className="muted">games won the title</small>
        <ol>{b.rows.map((r) => { const p = players.find((x) => x.id === r.playerId); return p && <li key={r.playerId}><Link to={`/player/${p.id}`} className="inline">#{p.number} {p.name}</Link><b>{r.count}</b></li>; })}</ol></div>))}
    </section>
  );
}

export default function Honors() {
  const { data } = useData();
  const { isAdmin } = useAuth();
  const { players } = data!;
  const honors = data!.honors.filter((s) => s.style !== 'moments'); // story cards have their own tab (Great Moments)
  const banners = honors.filter((s) => s.style === 'banners');
  const render = (s: HonorSection) => s.style === 'banners' ? <Banners s={s} /> : s.style === 'clubs' ? <ClubBanners s={s} players={players} /> : s.style === 'featured' ? <Featured s={s} players={players} /> : s.style === 'moments' ? <Moments s={s} players={players} /> : <YearList s={s} players={players} />;

  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('honors', '50% 30%')}>Honors &amp; Awards</h1>
      <HistoryNav />
      <PageIntro id="honors-intro" eyebrow="Honors & Awards" />
      {honors.length === 0 ? (
        <p className="muted">No honors yet.{isAdmin && <> Add them in <Link to="/admin" className="inline">Admin → honors</Link>.</>}</p>
      ) : (
        <>
          {banners.length > 0 && <div className="tiles honor-tiles">{banners.map((s) => <a key={s.id} href={`#${anchor(s)}`} className="tile"><small>{s.title}</small><b>{s.entries.length}</b></a>)}
            {honors.filter((s) => /runner/i.test(s.title)).map((s) => <a key={s.id} href={`#${anchor(s)}`} className="tile"><small>{s.title}</small><b>{s.entries.length}</b></a>)}</div>}
          <GameAwards />
          <nav className="jump">{honors.map((s) => <a key={s.id} href={`#${anchor(s)}`}>{s.title}</a>)}</nav>
          {/* Admin order throughout; short lists sit side by side, everything else spans the page. */}
          <div className="honor-cols">
            {honors.map((s) => {
              const wide = s.style !== 'list' || s.entries.length > 8;
              return (
                <section key={s.id} id={anchor(s)} className={`honor-sect${wide ? ' wide' : ''}`}>
                  {s.style !== 'featured' && <h3 className="sect">{s.title}</h3>}
                  {s.style !== 'featured' && s.note && <p className="muted">{s.note}</p>}
                  {render(s)}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
