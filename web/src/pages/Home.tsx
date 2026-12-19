import { useState } from 'react';
import { venueFor } from '../../../shared/venues';
import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { currentSeason, finals, fmtDate, fmtTime, gamesIn, playerStats, ranked, record, rsvpFor } from '../stats';
import { GameRow } from '../components/GameRow';
import { useAuth } from '../auth';
import { LeaderCard } from '../components/LeaderCard';
import { TEAM } from '../config';
import { Crest } from '../components/Crest';
import { OppBadge, useOpponent } from '../components/OppBadge';
import type { Game } from '../../../shared/types';
import { STRIP } from '../photos';
import { milestoneWatch } from '../milestones';
import { HYPE, HypeBackdrop, HypeModal, PLAYOFF_HYPE } from '../components/HypeVideo';
import { playoffTime } from '../../../shared/playoffs';

function Opp({ g }: { g: Game }) {
  const o = useOpponent(g);
  return <span className="mu-team"><OppBadge name={o.name} logoUrl={o.logoUrl} /><b>{o.name}</b></span>;
}

export default function Home() {
  const { data } = useData();
  const { isMember } = useAuth();
  const [playing, setPlaying] = useState(false);
  const { games, players, posts, seasons } = data!;
  // an upcoming playoff game on the schedule switches the hero to the playoff hype video (local date, not UTC)
  const playoffs = playoffTime(games, new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString());
  const hype = playoffs ? PLAYOFF_HYPE : HYPE;
  const watch = milestoneWatch(players, games, data!.seasonStats, data!.honors);
  const seasonLabel = currentSeason(games, seasons);
  const season = gamesIn(games, seasonLabel, seasons); // record and leaders are for this season only
  const rec = record(season);
  const next = games.find((g) => g.status === 'scheduled');
  const last = finals(games).at(-1);
  const { skaters } = playerStats(players.filter((p) => !p.retired), season);
  const pts = ranked(skaters.filter((s) => s.pts > 0), (s) => s.pts, (a, b) => b.g - a.g);
  return (
    <>
      <section className="hero has-video">
        <HypeBackdrop onPlay={() => setPlaying(true)} video={hype} />
        <div className="hero-in">
          <div className="hero-rec">
            <p className="eyebrow">{seasonLabel} season</p>
            <h1>{rec.w}-{rec.l}-{rec.otl}</h1>
            <div className="hero-stats">
              {[['PTS', rec.pts], ['GF', rec.gf], ['GA', rec.ga], ['DIFF', (rec.gf - rec.ga > 0 ? '+' : '') + (rec.gf - rec.ga)]].map(([k, v]) => <span key={k}><b>{v}</b><small>{k}</small></span>)}
            </div>
            <button type="button" className="watch" onClick={() => setPlaying(true)}><span className="watch-icon">▶</span> {playoffs ? 'Watch: Playoffs are coming' : 'Watch the Knights intro'}</button>
          </div>
          {next ? (
            <Link to={`/game/${next.id}`} className="matchup">
              <p className="eyebrow dark">{next.playoff ? 'Playoffs · ' : ''}Next game · {fmtDate(next.date, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
              <div className="mu-teams">
                <span className="mu-team"><Crest size={72} /><b>{TEAM.name}</b></span>
                <span className="mu-vs">VS<small>{fmtTime(next.date)}</small></span>
                <Opp g={next} />
              </div>
              <p className="mu-foot"><span>{(() => { const v = venueFor(next.location); return v ? `${v.name} · ${v.rink}` : next.location; })()}</span>{isMember ? <span className="tag">{rsvpFor(data!.checkins, next.id).ins.length} IN</span> : <span className="go">Game details →</span>}</p>
            </Link>
          ) : last ? (
            <Link to={`/game/${last.id}`} className="matchup">
              <p className="eyebrow dark">Last game · Final</p>
              <div className="mu-teams">
                <span className="mu-team"><Crest size={72} /><b>{TEAM.name}</b></span>
                <span className="mu-vs score">{last.ourScore}–{last.theirScore}</span>
                <Opp g={last} />
              </div>
            </Link>
          ) : null}
        </div>
      </section>
      {playing && <HypeModal onClose={() => setPlaying(false)} src={hype.full} poster={hype.poster} label={playoffs ? 'Playoffs are coming' : 'Knights hype video'} />}

      <div className="grid2">
        <section>
          <h3 className="sect">Recent &amp; upcoming</h3>
          <div className="card flush">
            {last && <GameRow g={last} />}
            {games.filter((g) => g.status === 'scheduled').slice(0, 4).map((g) => <GameRow key={g.id} g={g} />)}
          </div>
          <Link className="more" to="/schedule">Full schedule →</Link>
        </section>
        <section>
          <h3 className="sect">Points leaders</h3>
          <LeaderCard title="Points" rows={pts.map((r) => ({ player: r.player, value: String(r.pts), rank: r.rank, tied: r.tied }))} />
          <Link className="more" to="/stats">All stats →</Link>
        </section>
        {watch.length > 0 && (
          <section>
            <h3 className="sect">Milestone watch</h3>
            <div className="card flush milestones">{watch.slice(0, 5).map((m) => (
              <Link key={m.player.id} to={`/player/${m.player.id}`} className="milestone"><b>#{m.player.number} {m.player.name}</b><span><b>{m.toGo}</b> point{m.toGo === 1 ? '' : 's'} from the <b>{m.club} Club</b></span></Link>))}</div>
          </section>
        )}
      </div>

      {posts.length > 0 && (
        <section>
          <h3 className="sect">Latest news</h3>
          <div className="posts">
            {posts.slice(0, 3).map((p) => (
              <Link key={p.id} to={`/blog/${p.id}`} className="card post">
                <small>{fmtDate(p.date, { month: 'short', day: 'numeric', year: 'numeric' })}</small>
                <h4>{p.title}</h4>
                <p className="muted">{p.body.slice(0, 120)}{p.body.length > 120 ? '…' : ''}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Link to="/gallery" className="photo-strip" aria-label="Photo gallery">
        {STRIP.map((src) => <img key={src} src={src} alt="" loading="lazy" />)}
        <span className="strip-cta">Gallery →</span>
      </Link>
    </>
  );
}
