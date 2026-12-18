import { useState } from 'react';
import { useData } from '../DataContext';
import { Link } from 'react-router-dom';
import { currentSeason, gamesIn, pct, playerStats, ranked, record, seasonsOf } from '../stats';
import { Avatar } from '../components/Avatar';
import { LeaderCard } from '../components/LeaderCard';
import { sitePhoto } from '../photos';
import { MotionStrip } from '../components/MotionStrip';

function useSort<T>(rows: T[], init: keyof T & string) {
  const [key, setKey] = useState<string>(init);
  const sorted = [...rows].sort((a: any, b: any) => (b[key] ?? 0) - (a[key] ?? 0));
  return { sorted, key, th: (k: string, label: string) => <th className={key === k ? 'on' : ''} onClick={() => setKey(k)}>{label}</th> };
}

const ALL = 'all';

export default function Stats() {
  const { data } = useData();
  const { games, players, seasonStats, seasons: named } = data!;
  const current = currentSeason(games, named);
  const seasons = [current, ...seasonsOf(games, seasonStats, named).filter((s) => s !== current)];
  const [season, setSeason] = useState(current);
  const [showRetired, setShowRetired] = useState(false);
  const allTime = season === ALL;
  const sGames = allTime ? games : gamesIn(games, season, named);
  const sLegacy = allTime ? seasonStats : seasonStats.filter((l) => l.season === season);
  const rec = record(sGames);
  const hasRetired = players.some((p) => p.retired);
  // A single season lists whoever played in it (plus, for the current season, the whole active roster).
  // All-time lists the active roster, and alumni when the box is ticked.
  const pool = allTime ? (showRetired ? players : players.filter((p) => !p.retired)) : players;
  const all = playerStats(pool, sGames, sLegacy);
  const keep = <T extends { gp: number; player: { retired?: boolean } }>(r: T) => allTime || r.gp > 0 || (season === current && !r.player.retired);
  const skaters = all.skaters.filter(keep), goalies = all.goalies.filter(keep);
  const pointsBoard = ranked(skaters, (r) => r.pts, (a, b) => b.g - a.g || a.gp - b.gp);
  const sk = useSort(skaters.map((s) => ({ ...s, name: s.player.name })), 'pts');
  const showSog = skaters.some((s) => s.sog > 0);
  const anyS = (k: 'ppg' | 'shg' | 'gwg' | 'gtg' | 'soAtt') => skaters.some((s) => s[k] > 0); // each extra column shows only when someone has one
  const anyG = (k: 'w' | 'l' | 'otl' | 'so' | 'soSA') => goalies.some((s) => s[k] > 0);
  const showRec = anyG('w') || anyG('l') || anyG('otl'); // shown only when some row has shots (older imported totals may)
  const gl = useSort(goalies, 'svPct');
  const imported = sGames.every((g) => g.status !== 'final') && sLegacy.length > 0;
  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('stats', '50% 17%')}>Stats</h1>
      {seasons.length > 1 && (
        <label className="season-pick">Season <select value={season} onChange={(e) => setSeason(e.target.value)}>
          {seasons.map((s) => <option key={s} value={s}>{s}{s === current ? ' (current)' : ''}</option>)}
          <option value={ALL}>All-time</option>
        </select>{(() => { const named = data!.seasons.find((x) => x.name === season); return named && <Link to={`/seasons/${named.id}`} className="more season-wrap-link">Season wrap →</Link>; })()}</label>
      )}
      {seasons.length <= 1 && (() => { const named = data!.seasons.find((x) => x.name === current); return named && <p><Link to={`/seasons/${named.id}`} className="more">{named.name} season wrap →</Link></p>; })()}
      {rec.gp > 0 && <div className="tiles">
        {[['GP', rec.gp], ['W-L-OTL', `${rec.w}-${rec.l}-${rec.otl}`], ['PTS', rec.pts], ['GF', rec.gf], ['GA', rec.ga]].map(([k, v]) => <div key={k} className="tile"><small>{k}</small><b>{v}</b></div>)}
      </div>}
      {imported && <p className="muted">Season totals imported from team records; no game-by-game results.</p>}

      {allTime && hasRetired && <label className="check"><input type="checkbox" checked={showRetired} onChange={(e) => setShowRetired(e.target.checked)} /> Include retired players / alumni</label>}
      <MotionStrip clips={['crash-the-net', 'the-shot']} eyebrow="2016 championship" title="Go to the net" />
      <h3 className="sect">Team leaders</h3>
      <div className="leader-grid">
        <LeaderCard title="Points" rows={pointsBoard.filter((r) => r.pts > 0).map((r) => ({ player: r.player, value: String(r.pts), rank: r.rank, tied: r.tied }))} />
        <LeaderCard title="Goals" rows={ranked(skaters.filter((r) => r.g > 0), (r) => r.g, (a, b) => b.a - a.a).map((r) => ({ player: r.player, value: String(r.g), rank: r.rank, tied: r.tied }))} />
        <LeaderCard title="Assists" rows={ranked(skaters.filter((r) => r.a > 0), (r) => r.a, (a, b) => b.g - a.g).map((r) => ({ player: r.player, value: String(r.a), rank: r.rank, tied: r.tied }))} />
        <LeaderCard title="Save %" rows={ranked(goalies.filter((r) => r.sa > 0), (r) => r.svPct).map((r) => ({ player: r.player, value: pct(r.svPct), rank: r.rank, tied: r.tied }))} />
      </div>

      <h3 className="sect">Points leaderboard</h3>
      <div className="scroll"><table className="board"><thead><tr><th>Rk</th><th className="l">Player</th><th>GP</th><th>G</th><th>A</th><th>PTS</th><th>P/GP</th></tr></thead>
        <tbody>{pointsBoard.map((r) => <tr key={r.player.id} className={r.rank === 1 ? 'first' : ''}><td className="rk">{r.tied ? 'T' : ''}{r.rank}</td>
          <td className="l"><Link className="pl" to={`/player/${r.player.id}`}><Avatar player={r.player} size={34} /><span><b>{r.player.name}</b><small>#{r.player.number} · {r.player.position}</small></span></Link>{r.player.retired && <span className="tag">ALUM</span>}</td>
          <td>{r.gp}</td><td>{r.g}</td><td>{r.a}</td><td><b>{r.pts}</b></td><td>{r.gp ? (r.pts / r.gp).toFixed(2) : '–'}</td></tr>)}</tbody></table></div>

      <h3 className="sect">All skaters <small className="muted">(click a column to sort)</small></h3>
      <div className="scroll"><table><thead><tr><th>#</th><th className="l">Player</th><th>Pos</th>{sk.th('gp', 'GP')}{sk.th('g', 'G')}{sk.th('a', 'A')}{sk.th('pts', 'PTS')}{showSog && <>{sk.th('sog', 'SOG')}{sk.th('shPct', 'SH%')}</>}{sk.th('pim', 'PIM')}{anyS('ppg') && sk.th('ppg', 'PPG')}{anyS('shg') && sk.th('shg', 'SHG')}{anyS('gwg') && sk.th('gwg', 'GWG')}{anyS('gtg') && sk.th('gtg', 'GTG')}{anyS('soAtt') && sk.th('soG', 'Shootout')}</tr></thead>
        <tbody>{sk.sorted.map((s) => <tr key={s.player.id}><td>{s.player.number}</td><td className="l"><Link className="pl" to={`/player/${s.player.id}`}><Avatar player={s.player} size={28} />{s.player.name}</Link>{s.player.retired && <span className="tag">ALUM</span>}</td><td>{s.player.position}</td><td>{s.gp}</td><td>{s.g}</td><td>{s.a}</td><td><b>{s.pts}</b></td>{showSog && <><td>{s.sog}</td><td>{pct(s.shPct)}</td></>}<td>{s.pim}</td>{anyS('ppg') && <td>{s.ppg}</td>}{anyS('shg') && <td>{s.shg}</td>}{anyS('gwg') && <td>{s.gwg}</td>}{anyS('gtg') && <td>{s.gtg}</td>}{anyS('soAtt') && <td>{s.soG}/{s.soAtt}</td>}</tr>)}</tbody></table></div>

      <h3 className="sect">Goalies</h3>
      <div className="scroll"><table><thead><tr><th>#</th><th className="l">Player</th>{gl.th('gp', 'GP')}{gl.th('sa', 'SA')}{gl.th('ga', 'GA')}{gl.th('sv', 'SV')}{gl.th('svPct', 'SV%')}{gl.th('gaa', 'GAA')}{showRec && <>{gl.th('w', 'W')}{gl.th('l', 'L')}{gl.th('otl', 'OTL')}</>}{anyG('so') && gl.th('so', 'SO')}{anyG('soSA') && gl.th('soSA', 'Shootout')}</tr></thead>
        <tbody>{gl.sorted.map((s) => <tr key={s.player.id}><td>{s.player.number}</td><td className="l"><Link className="pl" to={`/player/${s.player.id}`}><Avatar player={s.player} size={28} />{s.player.name}</Link>{s.player.retired && <span className="tag">ALUM</span>}</td><td>{s.gp}</td><td>{s.sa}</td><td>{s.ga}</td><td>{s.sv}</td><td><b>{pct(s.svPct)}</b></td><td>{s.gaa.toFixed(2)}</td>{showRec && <><td>{s.w}</td><td>{s.l}</td><td>{s.otl}</td></>}{anyG('so') && <td>{s.so}</td>}{anyG('soSA') && <td title="shootout saves / attempts against">{s.soSA - s.soGA}/{s.soSA}</td>}</tr>)}</tbody></table></div>
    </>
  );
}
