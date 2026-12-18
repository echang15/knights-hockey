import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AlbumSummary } from '../../../shared/types';
import { AWARDS, awardTally } from '../../../shared/awards';
import { seasonStatus } from '../../../shared/seasons';
import { useData } from '../DataContext';
import { listAlbums } from '../api';
import { GameRow } from '../components/GameRow';
import { LeaderCard } from '../components/LeaderCard';
import { fmtDate, gamesIn, pct, playerStats, ranked, record } from '../stats';
import { sitePhoto } from '../photos';

/** One season on a page: record, leaders, game awards, results and the photo albums from those dates. */
export default function SeasonWrap() {
  const { id } = useParams();
  const { data } = useData();
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  useEffect(() => { listAlbums().then(setAlbums, () => setAlbums([])); }, []);
  const { seasons, games, players, seasonStats } = data!;
  const s = seasons.find((x) => x.id === id);
  if (!s) return <p>Season not found. <Link to="/stats" className="inline">Stats</Link></p>;
  const next = [...seasons].sort((a, b) => a.start.localeCompare(b.start)).find((x) => x.start > s.start);
  const sGames = gamesIn(games, s.name, seasons);
  const rec = record(sGames);
  const status = seasonStatus(s, seasons, new Date().toISOString().slice(0, 10));
  const { skaters, goalies } = playerStats(players, sGames, seasonStats.filter((l) => l.season === s.name));
  const board = (v: (r: (typeof skaters)[number]) => number) =>
    ranked(skaters.filter((r) => v(r) > 0), v).map((r) => ({ player: r.player, value: String(v(r)), rank: r.rank, tied: r.tied }));
  const inSeason = (date: string) => date >= s.start && (!next || date < next.start);
  const seasonAlbums = albums.filter((a) => inSeason(a.date));
  const tallies = AWARDS.map((a) => ({ ...a, rows: awardTally(sGames, a.key).slice(0, 3) })).filter((a) => a.rows.length);
  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('stats', '50% 17%')}>{s.name}</h1>
      <p className="muted season-wrap-sub">{status === 'current' ? 'Season in progress' : status === 'upcoming' ? 'Upcoming season' : 'Season wrap'} · {fmtDate(s.start + 'T12:00', { month: 'long', day: 'numeric', year: 'numeric' })}{next ? ` – ${fmtDate(next.start + 'T12:00', { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}</p>
      {rec.gp > 0 && <div className="tiles">{[['Record', `${rec.w}-${rec.l}-${rec.otl}`], ['Points', rec.pts], ['Goals for', rec.gf], ['Goals against', rec.ga], ['Games', rec.gp]].map(([k, v]) => <div key={k} className="tile"><small>{k}</small><b>{v}</b></div>)}</div>}
      {skaters.some((r) => r.gp > 0) && (
        <section><h3 className="sect">Season leaders</h3>
          <div className="leader-grid">
            <LeaderCard title="Points" rows={board((r) => r.pts)} />
            <LeaderCard title="Goals" rows={board((r) => r.g)} />
            <LeaderCard title="Assists" rows={board((r) => r.a)} />
            <LeaderCard title="Save %" rows={ranked(goalies.filter((r) => r.sa > 0), (r) => r.svPct).map((r) => ({ player: r.player, value: pct(r.svPct), rank: r.rank, tied: r.tied }))} />
          </div>
        </section>
      )}
      {tallies.length > 0 && (
        <section className="award-boards">{tallies.map((b) => (
          <div key={b.key} className={`card award-board ${b.key}`}><h3>{b.label}</h3><small className="muted">this season</small>
            <ol>{b.rows.map((r) => { const p = players.find((x) => x.id === r.playerId); return p && <li key={r.playerId}><Link to={`/player/${p.id}`} className="inline">#{p.number} {p.name}</Link><b>{r.count}</b></li>; })}</ol></div>))}
        </section>
      )}
      {seasonAlbums.length > 0 && (
        <section><h3 className="sect">Photos</h3>
          <div className="album-grid">{seasonAlbums.map((a) => (
            <Link key={a.id} to={`/gallery/${a.id}`} className="card album">{a.coverUrl ? <img src={a.coverUrl} alt="" loading="lazy" /> : <div className="album-empty">No photos yet</div>}
              <div className="album-meta"><b>{a.title}</b><small>{a.count} photo{a.count === 1 ? '' : 's'}</small></div></Link>))}</div>
        </section>
      )}
      <section><h3 className="sect">Results &amp; schedule</h3>
        {sGames.length ? <div className="card flush">{sGames.map((g) => <GameRow key={g.id} g={g} />)}</div> : <p className="muted">No games in this season yet.</p>}
      </section>
    </>
  );
}
