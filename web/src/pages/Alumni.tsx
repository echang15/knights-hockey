import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RosterTable } from './Roster';
import { useData } from '../DataContext';
import { HistoryNav } from '../components/HistoryNav';
import { LeaderCard } from '../components/LeaderCard';
import { LegacyCard } from '../components/PlayerCard';
import { byClass, pct, playerStats, ranked } from '../stats';
import { sitePhoto } from '../photos';
import { PageIntro } from '../components/PageIntro';

/** Every retired player: alumni career leaders, then classes by retirement year. */
export default function Alumni() {
  const { data } = useData();
  const { players, games, seasonStats } = data!;
  const alumni = players.filter((p) => p.retired);
  const { skaters, goalies } = playerStats(alumni, games, seasonStats);
  const inducted = alumni.filter((p) => p.hof).length;
  const [view, setView] = useState<'list' | 'cards'>(() => (localStorage.getItem('alumniView') as 'cards') ?? 'list');
  const pick = (v: typeof view) => { setView(v); localStorage.setItem('alumniView', v); };
  const last = (n: string) => n.replace(/\s+(Jr\.?|Sr\.?|II|III)$/i, '').split(' ').pop()!;
  const byLast = [...alumni].sort((a, b) => last(a.name).localeCompare(last(b.name)) || a.name.localeCompare(b.name));

  const board = (value: (r: (typeof skaters)[number]) => number) =>
    ranked(skaters.filter((r) => value(r) > 0), value, (a, b) => b.pts - a.pts).map((r) => ({ player: r.player, value: String(value(r)), rank: r.rank, tied: r.tied }));
  const gpBoard = ranked([...skaters, ...goalies].filter((r) => r.gp > 0), (r) => r.gp).map((r) => ({ player: r.player, value: String(r.gp), rank: r.rank, tied: r.tied }));
  const svBoard = ranked(goalies.filter((g) => g.sa > 0), (g) => g.svPct, (a, b) => b.gp - a.gp).map((r) => ({ player: r.player, value: pct(r.svPct), rank: r.rank, tied: r.tied }));

  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('alumni', '45% 18%')}>Alumni</h1>
      <HistoryNav />
      <PageIntro id="alumni-intro" eyebrow="Alumni" />
      {alumni.length === 0 ? <p className="muted">No retired players yet. Mark a player as retired in Admin → players, or import past seasons in Admin → history.</p> : (
        <>
          <p className="hof-intro">
            Everyone who has worn the sweater and moved on: <b>{alumni.length}</b> alumni.
            {inducted > 0 && <> {inducted} of them {inducted === 1 ? 'is' : 'are'} in the <Link to="/hall-of-fame" className="inline">Hall of Fame</Link>.</>}
          </p>

          {(board((r) => r.pts).length > 0 || gpBoard.length > 0) && <>
            <h3 className="sect">Alumni career leaders</h3>
            <div className="leader-grid">
              <LeaderCard title="Points" rows={board((r) => r.pts)} />
              <LeaderCard title="Goals" rows={board((r) => r.g)} />
              <LeaderCard title="Games played" rows={gpBoard} />
              {svBoard.length > 0 && <LeaderCard title="Save %" rows={svBoard} />}
            </div>
          </>}

          <div className="roster-bar spaced"><h3 className="sect grow">All alumni</h3><span className="seg">{(['list', 'cards'] as const).map((v) => <button key={v} className={view === v ? 'on' : ''} onClick={() => pick(v)}>{v === 'list' ? 'List' : 'Cards'}</button>)}</span></div>
          {view === 'list' ? <RosterTable ps={byLast} alumni /> : byClass(alumni, (p) => p.retiredYear).map(([year, ps]) => (
            <section key={year || 'unknown'}>
              <h3 className="sect">{year ? `Class of ${year}` : 'Year unknown'}</h3>
              <div className="hof-grid">{ps.map((p) => <LegacyCard key={p.id} p={p} showHofTag />)}</div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
