import { useState } from 'react';
import type { Game } from '../../../shared/types';
import { useData } from '../DataContext';
import { GameRow } from '../components/GameRow';
import { currentSeason, fmtDate, seasonOf } from '../stats';
import { seasonOrder } from '../../../shared/seasons';
import { sitePhoto } from '../photos';
import { Subscribe } from '../components/Subscribe';

export default function Schedule() {
  const { data } = useData();
  const { games, seasons } = data!;
  const current = currentSeason(games, seasons);
  // every season with games on the schedule (named or calendar fallback), newest first; the current one even if empty
  const options = seasonOrder([...new Set([current, ...games.map((g) => seasonOf(g.date, seasons))])], seasons);
  const [season, setSeason] = useState(current);
  const shown = games.filter((g) => seasonOf(g.date, seasons) === season);
  const byMonth = new Map<string, Game[]>();
  for (const g of shown) {
    const k = fmtDate(g.date, { month: 'long', year: 'numeric' });
    byMonth.set(k, [...(byMonth.get(k) ?? []), g]);
  }
  return (
    <>
      <h1 className="page has-photo" style={sitePhoto('schedule', '45% 72%')}>Schedule &amp; Results</h1>
      <div className="schedule-tools"><Subscribe /></div>
      {options.length > 1 && (
        <label className="season-pick">Season <select value={season} onChange={(e) => setSeason(e.target.value)}>
          {options.map((s) => <option key={s} value={s}>{s}{s === current ? ' (current)' : ''}</option>)}
        </select></label>
      )}
      {byMonth.size === 0 && <p className="muted">{games.length ? 'No games in this season yet.' : 'No games yet.'}</p>}
      {[...byMonth].map(([m, gs]) => (
        <section key={m}><h3 className="sect">{m}</h3><div className="card flush">{gs.map((g) => <GameRow key={g.id} g={g} />)}</div></section>
      ))}
    </>
  );
}
