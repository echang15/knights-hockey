import { useEffect, useState } from 'react';
import { opponentOf } from '../../../shared/teams';
import { AWARDS, playerAwards } from '../../../shared/awards';
import { milestoneWatch } from '../milestones';
import { EditMyProfile } from '../components/EditMyProfile';
import { Link, useParams } from 'react-router-dom';
import type { Player, TaggedPhoto } from '../../../shared/types';
import { useData } from '../DataContext';
import { useAuth } from '../auth';
import { saveTags, taggedPhotos } from '../api';
import { Lightbox } from '../components/Lightbox';
import { CaptainBadge, POS_NAME, posLabel, useMantooth } from '../components/playerBits';
import { fmtDate, gameLog, pct, playerStats, ranked, resultOf, seasonBySeason } from '../stats';

export default function PlayerPage() {
  const { id } = useParams();
  const { data } = useData();
  const p = data!.players.find((x) => x.id === id);
  const mantooth = useMantooth(id ?? '');
  if (!p) return <p>Player not found. <Link to="/roster">Back to roster</Link></p>;
  const isG = p.position === 'G';
  const { skaters, goalies } = playerStats(data!.players, data!.games, data!.seasonStats); // career: box scores + imported seasons
  const bySeason = seasonBySeason(p, data!.games, data!.seasonStats, data!.seasons);
  const s = skaters.find((x) => x.player.id === p.id), g = goalies.find((x) => x.player.id === p.id);
  const rank = s && s.gp ? ranked(skaters, (x) => x.pts, (a, b) => b.g - a.g).find((x) => x.player.id === p.id)?.rank : undefined;
  const tiles: [string, string | number][] = isG && g
    ? [['GP', g.gp], ...(g.w + g.l + g.otl ? [['W-L-OTL', `${g.w}-${g.l}-${g.otl}`] as [string, string]] : []), ['SA', g.sa], ['GA', g.ga], ['SV%', pct(g.svPct)], ['GAA', g.gaa.toFixed(2)], ...(g.so ? [['SO', g.so] as [string, number]] : [])]
    : s ? [['GP', s.gp], ['G', s.g], ['A', s.a], ['PTS', s.pts], ...(s.sog ? [['SOG', s.sog] as [string, number]] : []), ['PIM', s.pim], ...(s.ppg ? [['PPG', s.ppg] as [string, number]] : []), ...(s.gwg ? [['GWG', s.gwg] as [string, number]] : []), ['TEAM RANK', rank ? `#${rank}` : '–']] : [];
  for (const { key, label } of AWARDS) { const n = playerAwards(p.id, data!.games)[key]; if (n) tiles.push([label.toUpperCase(), n]); }
  const log = gameLog(p.id, data!.games);
  const info: [string, string | undefined][] = [
    ['Position', p.altPosition && p.altPosition !== p.position ? `${POS_NAME[p.position]} / ${POS_NAME[p.altPosition]}` : POS_NAME[p.position]],
    ['Shoots', p.shoots], ['Height', p.height], ['Weight', p.weight], ['Hometown', p.hometown], ['Grade', p.grade],
  ];
  const shown = info.filter((x): x is [string, string] => !!x[1]);
  return (
    <>
      <Link to={p.hof ? '/hall-of-fame' : p.retired ? '/alumni' : '/roster'} className="more">← {p.hof ? 'Hall of Fame' : p.retired ? 'Alumni' : 'Roster'}</Link>
      <div className="bio-hero" data-num={p.number}>
        {p.photoUrl ? <img className="bio-photo" src={p.photoUrl} alt={p.name} /> : <div className="bio-photo ph"><img src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} /></div>}
        <div className="bio-main">
          <p className="bio-line"><span className="bio-num">#{p.number}</span><span>{posLabel(p)}</span>{p.captain && <span className="bio-cap"><CaptainBadge p={p} /> {p.captain === 'C' ? 'Captain' : 'Alternate captain'}</span>}</p>
          {mantooth.length > 0 && <Link to="/honors" className="mantooth-badge" title="St. Dorothy Mantooth Memorial Award">★ Mantooth Award · {mantooth.map((w) => w.year).join(', ')}</Link>}
          {p.hof && <Link to="/hall-of-fame" className="hof-badge">★ Hall of Fame{p.hofYear ? ` · ${p.hofYear}` : ''}</Link>}
          <h1>{p.name}{p.retired && <span className="tag">ALUM{p.retiredYear ? ` ${p.retiredYear}` : ''}</span>}</h1>
          {shown.length > 0 && <dl className="bio-info">{shown.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </div>
      </div>
      <EditMyProfile p={p} />
      {p.hof && p.hofCitation && <blockquote className="hof-quote">“{p.hofCitation}”<cite>Hall of Fame{p.hofYear ? `, class of ${p.hofYear}` : ''}</cite></blockquote>}
      {p.bio && <section><h3 className="sect">Bio</h3>{p.bio.split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}</section>}
      {(() => { const m = milestoneWatch([p], data!.games, data!.seasonStats, data!.honors)[0]; return m && <p className="milestone-note"><b>{m.toGo}</b> career point{m.toGo === 1 ? '' : 's'} from the <b>{m.club} Club</b>.</p>; })()}
      {tiles.length > 0 && (isG ? g?.gp : s?.gp) ? <section><h3 className="sect">Career stats</h3><div className="tiles">{tiles.map(([k, v]) => <div key={k} className="tile"><small>{k}</small><b>{v}</b></div>)}</div></section> : null}
      {bySeason.length > 1 || (bySeason.length === 1 && data!.seasonStats.some((l) => l.playerId === p.id)) ? (
        <section><h3 className="sect">Season by season</h3>
          <div className="scroll"><table>
            <thead><tr><th>Season</th><th>GP</th>{isG ? <><th>SA</th><th>GA</th><th>SV%</th><th>GAA</th></> : <><th>G</th><th>A</th><th>PTS</th><th>PIM</th></>}</tr></thead>
            <tbody>{bySeason.map(({ season, skater, goalie }) => isG && goalie
              ? <tr key={season}><td>{season}</td><td>{goalie.gp}</td><td>{goalie.sa}</td><td>{goalie.ga}</td><td>{goalie.sa ? pct(goalie.svPct) : '–'}</td><td>{goalie.gaa.toFixed(2)}</td></tr>
              : skater && <tr key={season}><td>{season}</td><td>{skater.gp}</td><td>{skater.g}</td><td>{skater.a}</td><td>{skater.pts}</td><td>{skater.pim}</td></tr>)}
              {isG && g ? <tr className="total"><td>Career</td><td>{g.gp}</td><td>{g.sa}</td><td>{g.ga}</td><td>{g.sa ? pct(g.svPct) : '–'}</td><td>{g.gaa.toFixed(2)}</td></tr>
                : s && <tr className="total"><td>Career</td><td>{s.gp}</td><td>{s.g}</td><td>{s.a}</td><td>{s.pts}</td><td>{s.pim}</td></tr>}
            </tbody></table></div></section>
      ) : null}
      <Photos p={p} players={data!.players} />
      {log.length > 0 && (
        <section><h3 className="sect">Game log</h3>
          <div className="scroll"><table>
            <thead><tr><th>Date</th><th className="l">Opponent</th><th>Result</th>{isG ? <><th>SA</th><th>GA</th><th>SV%</th></> : <><th>G</th><th>A</th><th>PTS</th><th>SOG</th><th>PIM</th></>}</tr></thead>
            <tbody>{log.map(({ game, line }) => {
              const r = resultOf(game)!;
              return <tr key={game.id}><td>{fmtDate(game.date)}</td><td className="l"><Link to={`/game/${game.id}`}>vs {opponentOf(game, data!.teams).name}</Link></td><td>{r.label} {game.ourScore}-{game.theirScore}</td>
                {isG ? <><td>{line!.sa ?? 0}</td><td>{line!.ga ?? 0}</td><td>{line!.sa ? pct(((line!.sa) - (line!.ga ?? 0)) / line!.sa) : '–'}</td></>
                  : <><td>{line!.g ?? 0}</td><td>{line!.a ?? 0}</td><td>{(line!.g ?? 0) + (line!.a ?? 0)}</td><td>{line!.sog ?? 0}</td><td>{line!.pim ?? 0}</td></>}</tr>;
            })}</tbody></table></div></section>
      )}
    </>
  );
}

/** Gallery photos this player is tagged in. */
function Photos({ p, players }: { p: Player; players: Player[] }) {
  const { isAdmin } = useAuth();
  const [photos, setPhotos] = useState<TaggedPhoto[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const load = () => taggedPhotos(p.id).then(setPhotos, (e) => setErr((e as Error).message));
  useEffect(() => { setPhotos(null); setAll(false); load(); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = p.name.split(' ')[0];
  if (err) return <section><h3 className="sect">Photos</h3><p className="error">{err}</p></section>;
  if (!photos) return <section><h3 className="sect">Photos</h3><p className="muted">Loading…</p></section>;
  if (!photos.length) return (
    <section><h3 className="sect">Photos</h3>
      <p className="muted">No tagged photos of {first} yet.{isAdmin ? ' Open a photo in the gallery and use “Tag players”.' : ''}</p></section>
  );
  const LIMIT = 12;
  const shown = all ? photos : photos.slice(0, LIMIT);
  return (
    <section><h3 className="sect">Photos <small className="muted sect-count">{photos.length}</small></h3>
      <div className="photo-grid">{shown.map((m, i) => (
        <button key={m.id} className="photo" onClick={() => setOpen(i)} title={m.caption ? `${m.caption} — ${m.albumTitle}` : m.albumTitle}>
          <img src={m.thumbUrl} alt={m.caption ?? ''} loading="lazy" /><span className="photo-album">{m.albumTitle}</span>
        </button>))}</div>
      {photos.length > LIMIT && <button className="honor-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${photos.length} photos`}</button>}
      {open !== null && <Lightbox items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} players={players}
        onTags={isAdmin ? async (m, tags) => { await saveTags(m.id, tags); await load(); } : undefined} />}
    </section>
  );
}
