import { Link, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { Avatar } from '../components/Avatar';
import { fmtDate, gameLog, pct, playerStats, ranked, resultOf, seasonBySeason } from '../stats';

export default function PlayerPage() {
  const { id } = useParams();
  const { data } = useData();
  const p = data!.players.find((x) => x.id === id);
  if (!p) return <p>Player not found. <Link to="/roster">Back to roster</Link></p>;
  const isG = p.position === 'G';
  const { skaters, goalies } = playerStats(data!.players, data!.games, data!.seasonStats); // career: box scores + imported seasons
  const bySeason = seasonBySeason(p, data!.games, data!.seasonStats);
  const s = skaters.find((x) => x.player.id === p.id), g = goalies.find((x) => x.player.id === p.id);
  const rank = s && s.gp ? ranked(skaters, (x) => x.pts, (a, b) => b.g - a.g).find((x) => x.player.id === p.id)?.rank : undefined;
  const tiles: [string, string | number][] = isG && g
    ? [['GP', g.gp], ['SA', g.sa], ['GA', g.ga], ['SV', g.sv], ['SV%', pct(g.svPct)], ['GAA', g.gaa.toFixed(2)]]
    : s ? [['GP', s.gp], ['G', s.g], ['A', s.a], ['PTS', s.pts], ['SOG', s.sog], ['PIM', s.pim], ['TEAM RANK', rank ? `#${rank}` : '–']] : [];
  const log = gameLog(p.id, data!.games);
  const facts = [p.position === 'F' ? 'Forward' : p.position === 'D' ? 'Defense' : 'Goalie', p.shoots && `Shoots ${p.shoots}`, p.grade, p.hometown, p.height, p.weight].filter(Boolean) as string[];
  return (
    <>
      <Link to={p.hof ? '/hall-of-fame' : p.retired ? '/alumni' : '/roster'} className="more">← {p.hof ? 'Hall of Fame' : p.retired ? 'Alumni' : 'Roster'}</Link>
      <div className="bio-hero" data-num={p.number}>
        {p.photoUrl ? <img className="bio-photo" src={p.photoUrl} alt={p.name} /> : <div className="bio-photo ph"><img src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} /></div>}
        <div>
          <span className="bio-num">#{p.number}</span>
          {p.hof && <Link to="/hall-of-fame" className="hof-badge">★ Hall of Fame{p.hofYear ? ` · ${p.hofYear}` : ''}</Link>}
          <h1>{p.name}{p.retired && <span className="tag">ALUM{p.retiredYear ? ` ${p.retiredYear}` : ''}</span>}</h1>
          <p className="chips">{facts.map((f) => <span key={f}>{f}</span>)}</p>
        </div>
      </div>
      {p.hof && p.hofCitation && <blockquote className="hof-quote">“{p.hofCitation}”<cite>Hall of Fame{p.hofYear ? `, class of ${p.hofYear}` : ''}</cite></blockquote>}
      {p.bio && <section><h3 className="sect">Bio</h3>{p.bio.split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}</section>}
      {tiles.length > 0 && <section><h3 className="sect">Career stats</h3><div className="tiles">{tiles.map(([k, v]) => <div key={k} className="tile"><small>{k}</small><b>{v}</b></div>)}</div></section>}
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
      {log.length > 0 && (
        <section><h3 className="sect">Game log</h3>
          <div className="scroll"><table>
            <thead><tr><th>Date</th><th className="l">Opponent</th><th>Result</th>{isG ? <><th>SA</th><th>GA</th><th>SV%</th></> : <><th>G</th><th>A</th><th>PTS</th><th>SOG</th><th>PIM</th></>}</tr></thead>
            <tbody>{log.map(({ game, line }) => {
              const r = resultOf(game)!;
              return <tr key={game.id}><td>{fmtDate(game.date)}</td><td className="l"><Link to={`/game/${game.id}`}>{game.home ? 'vs' : '@'} {game.opponent}</Link></td><td>{r.label} {game.ourScore}-{game.theirScore}</td>
                {isG ? <><td>{line!.sa ?? 0}</td><td>{line!.ga ?? 0}</td><td>{line!.sa ? pct(((line!.sa) - (line!.ga ?? 0)) / line!.sa) : '–'}</td></>
                  : <><td>{line!.g ?? 0}</td><td>{line!.a ?? 0}</td><td>{(line!.g ?? 0) + (line!.a ?? 0)}</td><td>{line!.sog ?? 0}</td><td>{line!.pim ?? 0}</td></>}</tr>;
            })}</tbody></table></div></section>
      )}
    </>
  );
}
