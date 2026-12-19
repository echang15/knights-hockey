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
import { PERIODS, goalTags, boxScore, neighbours, periodLabel, playerLabel, teamStats } from '../../../shared/plays';
import { AWARDS } from '../../../shared/awards';
import { directionsLinks, venueFor } from '../../../shared/venues';
import { PinIcon } from '../components/GameActions';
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

/** Rink name, address and map links, for an upcoming game at a rink we know. */
function GettingThere({ location }: { location?: string }) {
  const v = venueFor(location);
  if (!v) return null;
  const d = directionsLinks(v);
  const link = (href: string, label: string, icon: JSX.Element) => <a href={href} target="_blank" rel="noopener noreferrer" className="ga-btn">{icon}<span>{label}</span></a>;
  return (
    <section className="getting-there"><h3 className="sect">Getting there</h3>
      <div className="venue-card">
        <div className="venue-pin"><PinIcon /></div>
        <div className="venue-info">
          <b>{v.name}</b><span className="venue-rink">{v.rink} · University of Delaware</span>
          <address>{v.address}</address>
        </div>
        <div className="venue-links">
          {link(d.google, 'Google Maps', <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M21.7 11.3 12.7 2.3a1 1 0 0 0-1.4 0l-9 9a1 1 0 0 0 0 1.4l9 9a1 1 0 0 0 1.4 0l9-9a1 1 0 0 0 0-1.4ZM14 14.5V12h-4v3H8v-4a1 1 0 0 1 1-1h5V7.5l3.5 3.5L14 14.5Z" /></svg>)}
          {link(d.apple, 'Apple Maps', <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M15 4 9 2 3 4v18l6-2 6 2 6-2V2l-6 2Zm0 15.8-6-2V4.2l6 2v13.6Z" /></svg>)}
          {link(d.waze, 'Waze', <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M12.5 3C7.8 3 4 6.4 4 10.6c0 1.4-.6 2.6-2 3.3.9 1.6 2.6 2.7 4.5 3a2.5 2.5 0 0 0 4.9.4h2.3a2.5 2.5 0 0 0 4.8-.6C21 15.3 22 13 22 10.6 22 6.4 17.2 3 12.5 3Zm-2.5 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm5 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm-5.2 2.3h.1c.4 0 .7.2.9.5.5.8 1.3 1.2 2.2 1.2s1.7-.4 2.2-1.2a1 1 0 0 1 1.7 1c-.9 1.4-2.3 2.2-3.9 2.2s-3-.8-3.9-2.2a1 1 0 0 1 .7-1.5Z" /></svg>)}
        </div>
      </div>
    </section>
  );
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
  const box = boxScore(g);
  const final = g.status === 'final';
  const ts = teamStats(g);
  const strip: [string, string | number][] = g.status === 'final' ? [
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
      <div className={`scoreboard${final ? '' : ' upcoming'}`}>
        <div className="side"><Crest size={final ? 64 : 150} /><small>KNIGHTS</small>{final && <b>{g.ourScore}</b>}</div>
        <div className="mid">{g.playoff && <span className="playoff-banner">PLAYOFFS</span>}<small>{r ? `FINAL${r.suffix}` : g.status === 'cancelled' ? 'POSTPONED' : 'UPCOMING'}</small><span>{fmtDate(g.date, { weekday: 'long', month: 'long', day: 'numeric' })}</span><span>{fmtTime(g.date)} · {venueFor(g.location)?.name ?? g.location}</span></div>
        <div className="side"><OppBadge name={opp.name} logoUrl={opp.logoUrl} size={final ? 64 : 150} /><small>{opp.name.toUpperCase()}</small>{final && <b>{g.theirScore}</b>}</div>
      </div>
      {box && (
        <div className="scroll"><table className="box-score">
          <thead><tr><th className="l">Final</th>{box.cols.map((c) => <th key={c}>{c}</th>)}<th className="t">T</th><th className="sog">SOG</th></tr></thead>
          <tbody>{box.rows.map((row) => (
            <tr key={row.team} className={row.total > box.rows[row.team === 'us' ? 1 : 0].total ? 'won' : ''}>
              <td className="l"><span className="box-team">{row.team === 'us' ? <Crest size={26} /> : <OppBadge name={opp.name} logoUrl={opp.logoUrl} size={26} />}{row.team === 'us' ? 'Knights' : opp.name}</span></td>
              {row.cells.map((c, i) => <td key={i}>{c ?? '–'}</td>)}
              <td className="t">{row.total}</td><td className="sog">{row.shots ?? '–'}</td>
            </tr>))}</tbody></table>
          {box.rows.some((r) => r.cells.some((c) => c === null)) && <p className="box-note muted">Goals by period show once every goal is logged with its period.</p>}
        </div>
      )}
      {strip.length > 0 && <div className="team-strip">{strip.map(([k, v]) => <div key={k}><b>{v}</b><small>{k}</small></div>)}</div>}
      {g.awards && (g.awards.macho || g.awards.wrench) && (
        <div className="game-awards">{AWARDS.map(({ key, label }) => { const p = data!.players.find((x) => x.id === g.awards?.[key]); return p && (
          <Link key={key} to={`/player/${p.id}`} className={`game-award ${key}`}><small>{label}</small><b>#{p.number} {p.name}</b></Link>); })}</div>
      )}
      {g.status === 'final' && <div className="game-page-actions"><ShareCardButton g={g} opp={opp} players={data!.players} /></div>}
      {g.status === 'scheduled' && <div className="game-page-actions"><GameActions g={g} opponent={opp.name} labels /></div>}
      {g.status === 'scheduled' && <GettingThere location={g.location} />}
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
