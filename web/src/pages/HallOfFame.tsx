import { Link } from 'react-router-dom';
import type { Player } from '../../../shared/types';
import { useData } from '../DataContext';
import { LeaderCard } from '../components/LeaderCard';
import { pct, playerStats, ranked, seasonBySeason } from '../stats';

const POS = { F: 'Forward', D: 'Defense', G: 'Goalie' } as const;

/** Retired players / alumni: career leaders, then every alum grouped into classes by the year they retired. */
export default function HallOfFame() {
  const { data } = useData();
  const { players, games, seasonStats } = data!;
  const alumni = players.filter((p) => p.retired);
  const { skaters, goalies } = playerStats(alumni, games, seasonStats);
  const sk = new Map(skaters.map((s) => [s.player.id, s])), gl = new Map(goalies.map((g) => [g.player.id, g]));

  // "2019-20" and "2020" both sort by their first year; alumni with no year go last.
  const classes = new Map<string, Player[]>();
  for (const p of alumni) classes.set(p.retiredYear || '', [...(classes.get(p.retiredYear || '') ?? []), p]);
  const order = [...classes.keys()].sort((a, b) => (!a ? 1 : !b ? -1 : b.localeCompare(a)));

  const board = (rows: typeof skaters, value: (r: (typeof skaters)[number]) => number) =>
    ranked(rows.filter((r) => value(r) > 0), value, (a, b) => b.pts - a.pts).map((r) => ({ player: r.player, value: String(value(r)), rank: r.rank, tied: r.tied }));
  const svBoard = ranked(goalies.filter((g) => g.sa > 0), (g) => g.svPct, (a, b) => b.gp - a.gp).map((r) => ({ player: r.player, value: pct(r.svPct), rank: r.rank, tied: r.tied }));

  return (
    <>
      <h1 className="page">Hall of Fame</h1>
      {alumni.length === 0 ? <p className="muted">No retired players yet. Mark a player as retired in Admin → players, or import past seasons in Admin → history.</p> : (
        <>
          <p className="hof-intro">Honoring everyone who has worn the sweater — <b>{alumni.length}</b> alumni and counting.</p>

          <h3 className="sect">Alumni career leaders</h3>
          <div className="leader-grid">
            <LeaderCard title="Points" rows={board(skaters, (r) => r.pts)} />
            <LeaderCard title="Goals" rows={board(skaters, (r) => r.g)} />
            <LeaderCard title="Games played" rows={ranked([...skaters, ...goalies].filter((r) => r.gp > 0), (r) => r.gp).map((r) => ({ player: r.player, value: String(r.gp), rank: r.rank, tied: r.tied }))} />
            {svBoard.length > 0 && <LeaderCard title="Save %" rows={svBoard} />}
          </div>

          {order.map((year) => (
            <section key={year || 'unknown'}>
              <h3 className="sect">{year ? `Class of ${year}` : 'Alumni'}</h3>
              <div className="hof-grid">{classes.get(year)!.sort((a, b) => a.name.localeCompare(b.name)).map((p) => {
                const seasons = seasonBySeason(p, games, seasonStats).map((s) => s.season);
                const span = seasons.length ? (seasons.length === 1 ? seasons[0] : `${seasons[0]} – ${seasons.at(-1)}`) : null;
                const s = sk.get(p.id), g = gl.get(p.id);
                const line: [string, string | number][] = p.position === 'G'
                  ? g && g.gp ? [['GP', g.gp], ['SV%', g.sa ? pct(g.svPct) : '–'], ['GAA', g.gaa.toFixed(2)]] : []
                  : s && s.gp ? [['GP', s.gp], ['G', s.g], ['A', s.a], ['PTS', s.pts]] : [];
                return (
                  <Link key={p.id} to={`/player/${p.id}`} className="card hof-card">
                    <div className="hof-photo" data-num={p.number || ''}>
                      {p.photoUrl ? <img src={p.photoUrl} alt={p.name} loading="lazy" /> : <img className="ph" src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
                    </div>
                    <div className="hof-body">
                      <small className="hof-meta">{p.number ? `#${p.number} · ` : ''}{POS[p.position]}</small>
                      <b className="hof-name">{p.name}</b>
                      {span && <small className="muted">{seasons.length} season{seasons.length === 1 ? '' : 's'} · {span}</small>}
                      {line.length > 0 && <div className="hof-stats">{line.map(([k, v]) => <span key={k}><b>{v}</b><small>{k}</small></span>)}</div>}
                    </div>
                  </Link>
                );
              })}</div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
