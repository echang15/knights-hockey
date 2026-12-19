import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { fmtDate, fmtTime, pct, resultOf } from '../stats';
import { Rsvp } from '../components/Rsvp';
import { Crest } from '../components/Crest';
import { OppBadge } from '../components/OppBadge';
import { GameActions } from '../components/GameActions';
import { ShareCardButton } from '../components/ShareCard';
import { opponentOf } from '../../../shared/teams';
import { PERIODS, goalTags, neighbours, periodLabel, periodSummary, playerLabel, teamStats } from '../../../shared/plays';
import { AWARDS } from '../../../shared/awards';
import type { Play, Player } from '../../../shared/types';

/** One play, worded like describePlay() in shared/plays.ts, with each player linked to their page. */
function PlayLine({ p, players, opp }: { p: Play; players: Player[]; opp: string }) {
  const who = (id?: string) => players.some((x) => x.id === id) ? <Link to={`/player/${id}`} className="inline">{playerLabel(id, players)}</Link> : <>{playerLabel(id, players)}</>;
  if (p.type === 'oppgoal') return <>Goal by {opp}</>;
  if (p.type === 'psmiss') return <>Penalty shot by {who(p.shooter)} (no goal)</>;
  if (p.type === 'goal' && p.ps) return <>Penalty-shot goal by {who(p.scorer)}</>;
  if (p.type === 'goal') {
    const helpers = [p.a1, p.a2].filter(Boolean) as string[];
    return <>Goal by {who(p.scorer)} ({helpers.length ? <>assisted by {who(helpers[0])}{helpers[1] && <> and {who(helpers[1])}</>}</> : 'unassisted'})</>;
  }
  return <>{who(p.player)}, {p.minutes} minutes for {p.infraction.toLowerCase()} (served by {who(p.servedBy ?? p.player)})</>;
}

/** The recap's optional voiceover: nothing downloads until the button is clicked, then it plays with controls. */
function RecapAudio({ src }: { src: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="recap-listen" onClick={() => setOpen(true)}><span className="recap-listen-icon" aria-hidden>▶</span> Listen to the recap</button>;
  return <audio className="recap-audio" src={src} controls autoPlay preload="auto" />;
}

export default function GamePage() {
  const { id } = useParams();
  const { data } = useData();
  const g = data!.games.find((x) => x.id === id);
  if (!g) return <p>Game not found. <Link to="/schedule">Back to schedule</Link></p>;
  const r = resultOf(g);
  const opp = opponentOf(g, data!.teams);
  const lines = (g.lines ?? []).map((l) => ({ l, p: data!.players.find((p) => p.id === l.playerId) })).filter((x) => x.p);
  const sk = lines.filter((x) => x.p!.position !== 'G'), gl = lines.filter((x) => x.p!.position === 'G');
  // skaters: most points first, then goals, then sweater number
  sk.sort((a, b) => ((b.l.g ?? 0) + (b.l.a ?? 0)) - ((a.l.g ?? 0) + (a.l.a ?? 0)) || (b.l.g ?? 0) - (a.l.g ?? 0) || a.p!.number - b.p!.number);
  const nav = neighbours(data!.games, g.id);
  const byPeriod = periodSummary(g);
  const ts = teamStats(g);
  const strip: [string, string | number][] = g.status === 'final' ? [
    ...(ts.shotsAgainst !== undefined ? [['Shots against', ts.shotsAgainst] as [string, number]] : []),
    ['PP goals', ts.ppg], ...(ts.shg ? [['SH goals', ts.shg] as [string, number]] : []), ['PIM', ts.pim],
    ...(ts.penaltyShots ? [['Penalty shots', ts.penaltyShots] as [string, number]] : []),
  ] : [];
  const who = (p: Player) => <Link to={`/player/${p.id}`} className="inline">{p.name}</Link>;
  const showSog = sk.some(({ l }) => (l.sog ?? 0) > 0); // skater SOG is no longer entered; hide the empty column
  return (
    <>
      <div className="game-nav">
        <Link to="/schedule" className="more">← Schedule</Link>
        <span className="game-nav-arrows">
          {nav.prev && <Link to={`/game/${nav.prev.id}`} className="game-nav-link" title="Previous game">‹ <span>{fmtDate(nav.prev.date, { month: 'short', day: 'numeric' })} vs {opponentOf(nav.prev, data!.teams).name}</span></Link>}
          {nav.next && <Link to={`/game/${nav.next.id}`} className="game-nav-link" title="Next game"><span>{fmtDate(nav.next.date, { month: 'short', day: 'numeric' })} vs {opponentOf(nav.next, data!.teams).name}</span> ›</Link>}
        </span>
      </div>
      <div className="scoreboard">
        <div className="side"><Crest size={64} /><small>KNIGHTS</small><b>{g.status === 'final' ? g.ourScore : '–'}</b></div>
        <div className="mid">{g.playoff && <span className="playoff-banner">PLAYOFFS</span>}<small>{r ? `FINAL${r.suffix}` : g.status === 'cancelled' ? 'POSTPONED' : 'UPCOMING'}</small><span>{fmtDate(g.date, { weekday: 'long', month: 'long', day: 'numeric' })}</span><span>{fmtTime(g.date)} · {g.location}</span></div>
        <div className="side"><OppBadge name={opp.name} logoUrl={opp.logoUrl} size={64} /><small>{opp.name.toUpperCase()}</small><b>{g.status === 'final' ? g.theirScore : '–'}</b></div>
      </div>
      {byPeriod && (
        <div className="scroll"><table className="period-score">
          <thead><tr><th className="l">Team</th>{byPeriod.periods.map((x) => <th key={x.period}>{periodLabel(x.period)}</th>)}<th>T</th></tr></thead>
          <tbody>
            <tr><td className="l">Knights</td>{byPeriod.periods.map((x) => <td key={x.period}>{x.us}</td>)}<td className="total">{byPeriod.us}</td></tr>
            <tr><td className="l">{opp.name}</td>{byPeriod.periods.map((x) => <td key={x.period}>{x.them}</td>)}<td className="total">{byPeriod.them}</td></tr>
          </tbody></table></div>
      )}
      {strip.length > 0 && <div className="team-strip">{strip.map(([k, v]) => <div key={k}><b>{v}</b><small>{k}</small></div>)}</div>}
      {g.awards && (g.awards.macho || g.awards.wrench) && (
        <div className="game-awards">{AWARDS.map(({ key, label }) => { const p = data!.players.find((x) => x.id === g.awards?.[key]); return p && (
          <Link key={key} to={`/player/${p.id}`} className={`game-award ${key}`}><small>{label}</small><b>#{p.number} {p.name}</b></Link>); })}</div>
      )}
      {g.status === 'final' && <div className="game-page-actions"><ShareCardButton g={g} opp={opp} players={data!.players} /></div>}
      {g.status === 'scheduled' && <div className="game-page-actions"><GameActions g={g} opponent={opp.name} labels /></div>}
      {g.status === 'scheduled' && <Rsvp game={g} />}
      {(g.plays?.length ?? 0) > 0 && (
        <section><h3 className="sect">Scoring &amp; penalties</h3>
          {[...PERIODS, undefined].map((per) => {
            const ps = g.plays!.filter((p) => p.period === per);
            return ps.length > 0 && (
              <div key={per ?? 'none'} className="period-block"><h4 className="period-bar">{periodLabel(per)}</h4>
                <ol className="game-plays">{ps.map((p) => (
                  <li key={p.id} className={p.type}><span className="play-team">{p.type === 'oppgoal' ? opp.name.toUpperCase() : 'KNIGHTS'}</span><span>{p.type === 'goal' ? <b><PlayLine p={p} players={data!.players} opp={opp.name} /></b> : <PlayLine p={p} players={data!.players} opp={opp.name} />}{goalTags(p).map((t) => <span key={t} className="tag goal-tag">{t}</span>)}</span></li>))}</ol>
              </div>
            );
          })}
        </section>
      )}
      {(g.recap || g.recapAudio) && <section><h3 className="sect">Recap</h3>
        {g.recapAudio && <RecapAudio src={g.recapAudio} />}
        {g.recap?.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</section>}
      {sk.length > 0 && (
        <section><h3 className="sect">Skaters</h3>
          <table><thead><tr><th>#</th><th className="l">Player</th><th>G</th><th>A</th><th>PTS</th>{showSog && <th>SOG</th>}<th>PIM</th></tr></thead>
            <tbody>{sk.map(({ l, p }) => <tr key={p!.id}><td>{p!.number}</td><td className="l">{who(p!)}</td><td>{l.g ?? 0}</td><td>{l.a ?? 0}</td><td>{(l.g ?? 0) + (l.a ?? 0)}</td>{showSog && <td>{l.sog ?? 0}</td>}<td>{l.pim ?? 0}</td></tr>)}</tbody></table></section>
      )}
      {gl.length > 0 && (
        <section><h3 className="sect">Goalies</h3>
          <table><thead><tr><th>#</th><th className="l">Player</th><th>SA</th><th>GA</th><th>SV</th><th>SV%</th>{gl.some(({ l }) => l.soSA) && <th>Shootout</th>}<th>Decision</th></tr></thead>
            <tbody>{gl.map(({ l, p }) => <tr key={p!.id}><td>{p!.number}</td><td className="l">{who(p!)}</td><td>{l.sa ?? 0}</td><td>{l.ga ?? 0}</td><td>{(l.sa ?? 0) - (l.ga ?? 0)}</td><td>{l.sa ? pct(((l.sa) - (l.ga ?? 0)) / l.sa) : '–'}</td>{gl.some(({ l: x }) => x.soSA) && <td>{l.soSA ? `${l.soSA - (l.soGA ?? 0)}/${l.soSA}` : '–'}</td>}<td>{l.w ? 'W' : l.l ? 'L' : l.otl ? 'OTL' : '–'}{l.so ? ' · SO' : ''}</td></tr>)}</tbody></table></section>
      )}
    </>
  );
}
