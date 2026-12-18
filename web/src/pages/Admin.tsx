import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Game, GoalieLine, Member, Player, Post, SkaterLine, Team } from '../../../shared/types';
import { useData } from '../DataContext';
import { signOut, useAuth } from '../auth';
import { inviteMember, listMembers, newId, remove, removeMember, save, sendCaptainDigest, setMemberPlayer, uploadAudio, uploadPhoto } from '../api';
import { Avatar } from '../components/Avatar';
import { toSquareJpeg } from '../image';
import { TaggedPhotoPicker } from '../components/TaggedPhotoPicker';
import { SignIn } from '../components/SignIn';
import { fmtDate, rsvpFor } from '../stats';
import { CURRENT_ROSTER, ROSTER_LABEL, activeFirst, nameKey } from '../../../shared/roster';
import { INACTIVE_ROSTER } from '../../../shared/alumni';
import ImportHistory from './ImportHistory';
import HonorsAdmin from './HonorsAdmin';
import SeasonsAdmin from './SeasonsAdmin';
import HistoryAdmin from './HistoryAdmin';
import { scoringRoster } from '../../../shared/scoring';
import { linesFromPlays } from '../../../shared/plays';
import { AWARDS } from '../../../shared/awards';
import { PlayPanel, defaultPlayed } from '../components/PlayPanel';
import { linkByName, opponentOf, teamsFromSchedule } from '../../../shared/teams';
import { OppBadge } from '../components/OppBadge';
import { awardMantooth, isMantooth, mantoothWins, removeMantooth } from '../../../shared/honors';

type Tab = 'games' | 'seasons' | 'teams' | 'players' | 'posts' | 'members' | 'history' | 'honors' | 'about';

/** Bulk-sets the uncontrolled "played" checkboxes in the button's fieldset; `pick` returns true/false, or undefined to leave a box alone. */
function tickPlayed(btn: HTMLElement, pick: (id: string) => boolean | undefined) {
  btn.closest('fieldset')?.querySelectorAll<HTMLInputElement>('input[name="played"]').forEach((box) => { const v = pick(box.value); if (v !== undefined) box.checked = v; });
}

export default function Admin() {
  const auth = useAuth();
  const [tab, setTab] = useState<Tab>('games');
  if (!auth.isMember) return <SignIn title="Admin sign-in" />;
  if (!auth.isAdmin) return <><h1 className="page">Admin</h1><p>Your account is a player account, which can check players in for games but not edit the site. Ask an admin if you need more access.</p><button className="btn ghost" onClick={signOut}>Sign out</button></>;
  return (
    <>
      <h1 className="page">Admin</h1>
      <p className="muted">Signed in as {auth.email} <button className="btn ghost" onClick={signOut}>Sign out</button></p>
      <div className="tabs">{(['games', 'seasons', 'teams', 'players', 'posts', 'about', 'honors', 'members', 'history'] as Tab[]).map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'games' && <Games />}{tab === 'seasons' && <SeasonsAdmin />}{tab === 'teams' && <Teams />}{tab === 'players' && <Players />}{tab === 'posts' && <Posts />}{tab === 'members' && <Members />}{tab === 'history' && <ImportHistory />}{tab === 'honors' && <HonorsAdmin />}{tab === 'about' && <HistoryAdmin />}
    </>
  );
}

/** Invite players/admins. They get an email with a temporary password. A player account is tied to exactly one roster player. */
function Members() {
  const auth = useAuth();
  const { data } = useData();
  const roster = data!.players.filter((p) => !p.retired);
  const [list, setList] = useState<Member[] | null>(null);
  const [msg, setMsg] = useState('');
  const [role, setRole] = useState<Member['role']>('player');
  const load = () => listMembers().then(setList).catch((e) => setMsg('Error: ' + e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);
  const invite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    try { await inviteMember(String(f.get('email')), role, String(f.get('playerId') ?? '')); setMsg('Invitation sent ✓'); form.reset(); await load(); }
    catch (x) { setMsg('Error: ' + (x as Error).message); }
  };
  const link = async (m: Member, playerId: string) => {
    try { await setMemberPlayer(m.email, playerId || null); setMsg(`Updated ${m.email} ✓`); await load(); } catch (x) { setMsg('Error: ' + (x as Error).message); }
  };
  const del = async (m: Member) => {
    if (!confirm(`Remove ${m.email}? They will lose access immediately.`)) return;
    try { await removeMember(m.email); setMsg('Removed ✓'); await load(); } catch (x) { setMsg('Error: ' + (x as Error).message); }
  };
  const name = (id?: string) => data!.players.find((p) => p.id === id);
  return (
    <>
      <form onSubmit={invite} className="card form"><div className="row">
        <label>Email<input name="email" type="email" required /></label>
        <label>Role<select value={role} onChange={(e) => setRole(e.target.value as Member['role'])}><option value="player">Player / family — checks in their own player</option><option value="admin">Admin — edits everything, can mark any player</option></select></label>
        <label>{role === 'player' ? 'Linked player (required)' : 'Linked player (optional)'}
          <select name="playerId" required={role === 'player'} defaultValue=""><option value="">{role === 'player' ? 'Select a player…' : '— none —'}</option>{roster.map((p) => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}</select></label>
      </div><div><button className="btn">Send invitation</button> <span className="muted">{msg}</span></div></form>
      <p className="muted">Each player account checks in only its own player; admins can mark anyone. Guests (not signed in) see the schedule, scores and stats only.</p>
      <div className="card flush">{(list ?? []).map((m) => (
        <div key={m.email} className="admin-row"><span>{m.email} <span className="tag">{m.role.toUpperCase()}</span>{m.status === 'FORCE_CHANGE_PASSWORD' && <small className="muted"> invited, not signed in yet</small>}</span>
          <span className="link-edit">
            <select value={m.playerId ?? ''} onChange={(e) => link(m, e.target.value)} title="Which roster player this account checks in">
              {m.role === 'admin' && <option value="">— none —</option>}
              {m.role === 'player' && !roster.some((p) => p.id === m.playerId) && <option value="">{m.playerId && name(m.playerId) ? `${name(m.playerId)!.name} (retired)` : 'Select a player…'}</option>}
              {roster.map((p) => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}
            </select>
            {m.email.toLowerCase() !== auth.email?.toLowerCase() && <button className="btn danger" onClick={() => del(m)}>Remove</button>}
          </span></div>))}
        {list?.length === 0 && <div className="admin-row muted">No members yet.</div>}</div>
    </>
  );
}

function useSaver() {
  const { reload } = useData();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return {
    msg, busy,
    run: async (fn: () => Promise<unknown>) => {
      setBusy(true);
      try { await fn(); await reload(); setMsg('Saved ✓'); } catch (e) { setMsg('Error: ' + (e as Error).message); }
      setBusy(false);
    },
  };
}
const num = (v: FormDataEntryValue | null) => (v === null || v === '' ? undefined : Number(v));

function Games() {
  const { data } = useData();
  const [editing, setEditing] = useState<Game | null>(null);
  const s = useSaver();
  const blank = (): Game => ({ id: newId('g'), date: new Date().toISOString().slice(0, 11) + '18:00', opponent: '', location: '', status: 'scheduled' });
  const isNew = !!editing && !data!.games.some((g) => g.id === editing.id);
  const form = (g: Game) => <GameForm key={g.id} game={g} players={data!.players} onCancel={() => setEditing(null)} onSave={(out) => s.run(async () => { await save('games', out); setEditing(null); })} />;
  return (
    <>
      <button className="btn" onClick={() => setEditing(blank())}>+ New game</button> <span className="muted">{s.msg}</span>
      <CaptainDigest />
      {/* a new game's form sits at the top; an existing game's opens in place, under its own row */}
      {editing && isNew && form(editing)}
      <div className="card flush">{[...data!.games].reverse().map((g) => (
        <div key={g.id}>
          <div className={`admin-row${editing?.id === g.id ? ' editing' : ''}`}>
            <span>{fmtDate(g.date, { month: 'short', day: 'numeric', year: 'numeric' })} — vs {opponentOf(g, data!.teams).name} {g.playoff && <span className="tag playoff-tag">PLAYOFFS</span>} {g.status === 'final' && <b>({g.ourScore}-{g.theirScore})</b>}</span>
            <span>{g.status === 'scheduled'
              ? <Link to={`/game/${g.id}`} className="btn ghost" title="Open the game page to check players in or out">Check-ins{(() => { const r = rsvpFor(data!.checkins, g.id); return r.ins.length + r.outs.length ? ` (${r.ins.length} in)` : ''; })()}</Link>
              : <Link to={`/game/${g.id}`} className="btn ghost">Game page</Link>} {editing?.id === g.id
              ? <button className="btn ghost" onClick={() => setEditing(null)}>Close</button>
              : <button className="btn ghost" onClick={() => setEditing(g)}>Edit</button>} <button className="btn danger" onClick={() => confirm('Delete game?') && s.run(() => remove('games', g.id))}>Delete</button></span>
          </div>
          {editing?.id === g.id && <div className="inline-edit">{form(editing)}</div>}
        </div>))}</div>
    </>
  );
}

function GameForm({ game, players, onSave, onCancel }: { game: Game; players: Player[]; onSave: (g: Game) => void; onCancel: () => void }) {
  const [status, setStatus] = useState(game.status);
  const [decision, setDecision] = useState<NonNullable<Game['decision']>>(game.decision ?? 'REG');
  const { data } = useData();
  const [recapAudio, setRecapAudio] = useState((data?.games.find((g) => g.id === game.id) ?? game).recapAudio);
  const [audioState, setAudioState] = useState('');
  const pickAudio = async (file?: File) => {
    if (!file) return;
    setAudioState('Uploading…');
    try { setRecapAudio(await uploadAudio(game.id, file)); setAudioState('Uploaded ✓ — remember to Save game'); }
    catch (e) { setAudioState('Error: ' + (e as Error).message); }
  };
  // active players (and anyone already in this box score), checked-in players first
  const rows = scoringRoster(players, game, data?.checkins ?? []);
  const stored = data?.games.find((g) => g.id === game.id);
  const inIds = rows.filter((r) => r.status === 'in').map((r) => r.player.id);
  const dressed = new Set(defaultPlayed(stored ?? game, inIds));
  const netminders = rows.map((r) => r.player).filter((p) => p.position === 'G' || p.altPosition === 'G');
  const src = stored ?? game;
  const goalieLine = (id: string): GoalieLine | undefined => src.goalies?.find((g) => g.playerId === id) ?? src.lines?.find((l) => l.playerId === id);
  const skaterLine = (id: string) => src.skaters?.find((x) => x.playerId === id) ?? src.lines?.find((l) => l.playerId === id);
  // who gets the W/L/OTL: as saved, else the goalie who faced the most shots, else the first goalie
  const decisionGoalie = src.goalies?.find((g) => g.decision)?.playerId
    ?? [...netminders].sort((a, b) => (goalieLine(b.id)?.sa ?? -1) - (goalieLine(a.id)?.sa ?? -1))[0]?.id;
  const shootout = status === 'final' && decision === 'SO';
  const teams = data?.teams ?? [];
  // a game from before teams existed whose name matches no team keeps its text as an option
  const current = opponentOf(game, teams);
  const LEGACY = '__text';
  const pickOpponent = (id: string): Pick<Game, 'opponent' | 'opponentId'> => {
    const t = teams.find((x) => x.id === id);
    return t ? { opponent: t.name, opponentId: t.id } : { opponent: game.opponent };
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const out: Game = {
      id: game.id, date: String(f.get('date')), ...pickOpponent(String(f.get('opponentId'))),
      location: String(f.get('location')), status, recap: String(f.get('recap') ?? '') || undefined,
      ...(recapAudio && { recapAudio }), // the voiceover is kept unless removed below
      ...(f.get('playoff') === 'on' && { playoff: true }),
    };
    const awards = Object.fromEntries(AWARDS.map(({ key }) => [key, String(f.get(`award.${key}`) ?? '')]).filter(([, v]) => v));
    if (Object.keys(awards).length) out.awards = awards;
    if (status === 'final') {
      out.ourScore = num(f.get('our')) ?? 0; out.theirScore = num(f.get('their')) ?? 0;
      out.decision = decision;
    }
    // plays come from the stored game (PlayPanel saves them as they're logged), never this form's older copy
    const plays = stored?.plays ?? game.plays ?? [];
    const played = f.getAll('played').map(String);
    const pick = String(f.get('goalieDecision') ?? '');
    const goalies: GoalieLine[] = status === 'final'
      ? netminders.map((p): GoalieLine => ({
          playerId: p.id, sa: num(f.get(`${p.id}.sa`)), ga: num(f.get(`${p.id}.ga`)),
          ...(shootout && { soSA: num(f.get(`${p.id}.soSA`)), soGA: num(f.get(`${p.id}.soGA`)) }),
          ...(pick === p.id && { decision: true, ...(!f.get(`${p.id}.shutout`) && { shutout: false }) }),
        })).filter((g) => g.sa !== undefined || g.ga !== undefined || g.decision)
      : stored?.goalies ?? game.goalies ?? [];
    const skaters: SkaterLine[] = rows.map((r) => r.player).filter((p) => p.position !== 'G').map((p) => ({
      playerId: p.id, sog: num(f.get(`${p.id}.sog`)), ...(shootout && { soAtt: num(f.get(`${p.id}.soAtt`)), soG: num(f.get(`${p.id}.soG`)) }),
    })).filter((x) => x.sog !== undefined || x.soAtt !== undefined || x.soG !== undefined);
    const result = status === 'final' ? { our: out.ourScore!, their: out.theirScore!, decision } : undefined;
    Object.assign(out, { plays, played, goalies, skaters, lines: linesFromPlays(plays, played, goalies, skaters, result) });
    onSave(out);
  };
  return (
    <form onSubmit={submit} className="card form">
      <div className="row">
        <label>Date/time<input name="date" type="datetime-local" defaultValue={game.date} required /></label>
        <label>Opponent<select name="opponentId" defaultValue={current.teamId ?? (game.opponent ? LEGACY : '')} required>
          <option value="" disabled>{teams.length ? 'Choose a team…' : 'Add teams in the teams tab first'}</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          {!current.teamId && game.opponent && <option value={LEGACY}>{game.opponent} (not in teams)</option>}
        </select></label>
        <label>Location<input name="location" defaultValue={game.location} /></label>
        <label className="check playoff-check"><span><input type="checkbox" name="playoff" defaultChecked={!!game.playoff} /> Playoff game</span></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value as Game['status'])}><option value="scheduled">Scheduled</option><option value="final">Final</option><option value="cancelled">Cancelled</option></select></label>
      </div>
      {status === 'final' && (
        <>
          <div className="row">
            <label>Knights score<input name="our" type="number" min="0" defaultValue={game.ourScore} required /></label>
            <label>Opponent score<input name="their" type="number" min="0" defaultValue={game.theirScore} required /></label>
            <label>Decided in<select value={decision} onChange={(e) => setDecision(e.target.value as NonNullable<Game['decision']>)}><option value="REG">Regulation</option><option value="OT">OT</option><option value="SO">Shootout</option></select></label>
          </div>
          <div className="row award-pick">{AWARDS.map(({ key, label }) => (
            <label key={key}>{label}<select name={`award.${key}`} defaultValue={src.awards?.[key] ?? ''}><option value="">– none –</option>{rows.map(({ player: p }) => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}</select></label>))}</div>
          <label>Recap<textarea name="recap" rows={4} defaultValue={game.recap} /></label>
          {recapAudio && <div className="recap-attached"><span>🔊 Voice recap attached</span> <audio src={recapAudio} controls preload="none" /> <button type="button" className="btn ghost" onClick={() => confirm('Remove the voice recap from this game? (Save to apply.)') && setRecapAudio(undefined)}>Remove</button></div>}
          <label className="recap-upload">{recapAudio ? 'Replace the voice recap' : 'Voice recap (optional)'}<input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,.mp3,.m4a,.wav" disabled={audioState === 'Uploading…'} onChange={(e) => pickAudio(e.target.files?.[0])} />
            <small className="muted">{audioState || 'MP3, M4A or WAV, up to 25 MB. Visitors get a “Listen to the recap” button.'}</small></label>
          <div className="goalie-fields"><h4>Goalies</h4>
            {netminders.length === 0 && <p className="muted">No goalies on the roster.</p>}
            {netminders.map((p) => { const l = goalieLine(p.id); const n = (k: keyof GoalieLine) => (typeof l?.[k] === 'number' ? (l[k] as number) : undefined); return (
              <div key={p.id} className="row"><span className="goalie-name">#{p.number} {p.name}</span>
                <label>Shots against<input name={`${p.id}.sa`} type="number" min="0" inputMode="numeric" defaultValue={n('sa')} /></label>
                <label>Goals against<input name={`${p.id}.ga`} type="number" min="0" inputMode="numeric" defaultValue={n('ga')} /></label>
                {shootout && <><label>SO attempts against<input name={`${p.id}.soSA`} type="number" min="0" inputMode="numeric" defaultValue={n('soSA')} /></label>
                  <label>SO goals against<input name={`${p.id}.soGA`} type="number" min="0" inputMode="numeric" defaultValue={n('soGA')} /></label></>}
                <label className="check"><span><input type="radio" name="goalieDecision" value={p.id} defaultChecked={p.id === decisionGoalie} /> Decision (W/L/OTL)</span></label>
                <label className="check"><span><input type="checkbox" name={`${p.id}.shutout`} defaultChecked={l?.shutout !== false} /> Shutout if they allowed 0</span></label></div>); })}
            <small className="muted">Leave a goalie blank if they didn’t play. The decision goalie gets the win, loss or OT loss from the final score.</small>
          </div>
        </>
      )}
      <PlayPanel game={game} />
      <fieldset className="played"><legend>Played</legend>
        <div className="played-bulk">
          <button type="button" className="btn ghost" disabled={!inIds.length} onClick={(e) => tickPlayed(e.currentTarget, (id) => inIds.includes(id) || undefined)}>✓ Select all checked-in ({inIds.length})</button>
          <button type="button" className="btn ghost" onClick={(e) => tickPlayed(e.currentTarget, () => false)}>Clear all</button>
        </div>
        <table className="played-table"><thead><tr><th>Played</th><th className="l">Player</th><th>SOG</th>{shootout && <><th>SO att</th><th>SO goals</th></>}</tr></thead>
          <tbody>{rows.map(({ player: p, status: rsvp }) => { const l = skaterLine(p.id); const G = p.position === 'G'; const cell = (k: 'sog' | 'soAtt' | 'soG') => <td>{G ? null : <input name={`${p.id}.${k}`} type="number" min="0" inputMode="numeric" defaultValue={l?.[k]} aria-label={`${p.name} ${k}`} />}</td>; return (
            <tr key={p.id}><td><input type="checkbox" name="played" value={p.id} defaultChecked={dressed.has(p.id)} aria-label={`${p.name} played`} /></td>
              <td className="l">#{p.number} {p.name}{rsvp && <span className={`tag rsvp-${rsvp}`}>{rsvp === 'in' ? 'IN' : 'OUT'}</span>}{p.retired && <span className="tag">ALUM</span>}{G && <span className="tag">G</span>}</td>
              {cell('sog')}{shootout && <>{cell('soAtt')}{cell('soG')}</>}</tr>); })}</tbody></table>
        <small className="muted">Everyone ticked gets a game played. Checked-in players start ticked. Shots and shootout numbers are for skaters; goalie numbers go in Goalies above.</small>
      </fieldset>
      <div><button className="btn">Save game</button> <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

/** Game days at 9 AM the captain and alternates get an email: today's games and who's in, out, or hasn't answered. */
function CaptainDigest() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await sendCaptainDigest();
      setMsg(r.skipped === 'no game today' ? 'No game today, so nothing was sent.'
        : `Sent to ${r.sent} captain${r.sent === 1 ? '' : 's'}.` + (r.failed ? ` ${r.failed} couldn’t be delivered (address not verified yet?).` : '') + (r.unlinked.length ? ` Not linked to an account: ${r.unlinked.join(', ')}.` : ''));
    } catch (e) { setMsg('Error: ' + (e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="captain-digest">
      <span className="muted">Game days, 9 AM: the captain and alternates get today’s in / out / no-response list by email.</span>
      <button type="button" className="btn ghost" disabled={busy} onClick={go}>{busy ? 'Sending…' : 'Send today’s captain email now'}</button>
      {msg && <span className="muted">{msg}</span>}
    </div>
  );
}

/** Admin → Teams: the league's other teams (name and logo), picked from a list when scheduling games. */
function Teams() {
  const { data } = useData();
  const [editing, setEditing] = useState<Team | null>(null);
  const s = useSaver();
  const { teams, games } = data!;
  const missing = teamsFromSchedule(games, teams);
  const played = (t: Team) => games.filter((g) => opponentOf(g, teams).teamId === t.id).length;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const t: Team = { id: editing!.id, name: String(f.get('name')).trim(), logoUrl: String(f.get('logoUrl')) || undefined };
    s.run(async () => {
      // older games find their team by name: pin them to it first so a rename doesn't cut them loose
      for (const g of linkByName(games, teams, t.id)) await save('games', g);
      await save('teams', t); setEditing(null);
    });
  };
  return (
    <>
      <button className="btn" onClick={() => setEditing({ id: newId('t'), name: '' })}>+ New team</button> <span className="muted">{s.msg}</span>
      {missing.length > 0 && (
        <div className="card form">
          <b>{missing.length} opponent{missing.length === 1 ? '' : 's'} on the schedule {missing.length === 1 ? 'is' : 'are'} not in the list yet</b>
          <span className="muted">{missing.join(', ')}</span>
          <div><button className="btn" disabled={s.busy} onClick={() => s.run(async () => { for (const name of missing) await save('teams', { id: newId('t'), name }); })}>Add {missing.length === 1 ? 'it' : 'them'}</button></div>
        </div>
      )}
      {editing && (
        <form key={editing.id} onSubmit={submit} className="card form">
          <div className="row"><label>Team name<input name="name" defaultValue={editing.name} maxLength={60} required autoFocus /></label></div>
          <LogoField team={editing} />
          <div><button className="btn" disabled={s.busy}>Save team</button> <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div>
        </form>
      )}
      <div className="card flush">{teams.length === 0 && <div className="admin-row muted">No teams yet.</div>}{teams.map((t) => (
        <div key={t.id} className="admin-row">
          <span className="team-row"><OppBadge name={t.name} logoUrl={t.logoUrl} size={36} /> <b>{t.name}</b> <span className="muted">{played(t)} game{played(t) === 1 ? '' : 's'}</span></span>
          <span><button className="btn ghost" onClick={() => setEditing(t)}>Edit</button> <button className="btn danger" onClick={() => confirm(`Delete ${t.name}?${played(t) ? ' Its games keep the name, without the logo.' : ''}`) && s.run(() => remove('teams', t.id))}>Delete</button></span>
        </div>))}</div>
    </>
  );
}

/** Fits a logo inside a white square (no cropping; transparent areas become white), as a JPEG. */
async function toLogoJpeg(file: File, side = 320): Promise<string> {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas'); c.width = c.height = side;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, side, side);
  const k = (side * 0.9) / Math.max(bmp.width, bmp.height), w = bmp.width * k, h = bmp.height * k;
  x.drawImage(bmp, (side - w) / 2, (side - h) / 2, w, h);
  return c.toDataURL('image/jpeg', 0.9).split(',')[1];
}

function LogoField({ team }: { team: Team }) {
  const [url, setUrl] = useState(team.logoUrl ?? '');
  const [state, setState] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    setState('Uploading…');
    try { setUrl(await uploadPhoto(team.id, await toLogoJpeg(file))); setState('Uploaded ✓ — remember to Save'); }
    catch (e) { setState('Error: ' + (e as Error).message); }
  };
  return (
    <div className="photo-field">
      <OppBadge name={team.name || '?'} logoUrl={url || undefined} size={72} />
      <div>
        <label>Logo<input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
        <small className="muted">{state || 'Any image (PNG with a transparent background works best); it is fitted to a circle automatically.'}</small>
        {url && <button type="button" className="btn ghost" onClick={() => setUrl('')}>Remove logo</button>}
      </div>
      <input type="hidden" name="logoUrl" value={url} />
    </div>
  );
}

/** One-click import of the current roster (shared/roster.ts): updates players matched by name, adds the rest. */
function LoadRoster() {
  const { data } = useData();
  const s = useSaver();
  const [retireOthers, setRetireOthers] = useState(true);
  const byName = new Map(data!.players.map((p) => [nameKey(p.name), p]));
  const rows = CURRENT_ROSTER.map((r) => ({ r, match: byName.get(nameKey(r.name)) }));
  const keys = new Set(CURRENT_ROSTER.map((r) => nameKey(r.name)));
  const others = data!.players.filter((p) => !p.retired && !keys.has(nameKey(p.name)));
  const done = rows.every(({ r, match }) => match && !match.retired && match.number === r.number && (!r.photoUrl || match.photoUrl));
  if (done) return null;
  const year = String(new Date().getFullYear());
  const load = () => s.run(async () => {
    for (const { r, match } of rows) {
      // Keep what an admin already added (bio, a better photo, Hall of Fame); fill in and refresh the rest.
      const p: Player = match
        ? { ...match, ...Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== undefined && !(k === 'photoUrl' && match.photoUrl && !match.photoUrl.startsWith('/roster/')))), retired: undefined, retiredYear: undefined } as Player
        : { id: newId('p'), ...r };
      await save('players', p);
    }
    if (retireOthers) for (const p of others) await save('players', { ...p, retired: true, retiredYear: p.retiredYear ?? year });
  });
  const updates = rows.filter((x) => x.match).length;
  return (
    <div className="card form hof-fields">
      <b>Load the {ROSTER_LABEL} roster</b>
      <span className="muted">{CURRENT_ROSTER.length} players with numbers, positions, height, weight, hometowns, captains and photos. {updates} already on the site will be updated (their bios and stats are kept); {CURRENT_ROSTER.length - updates} will be added.</span>
      {others.length > 0 && <label className="check"><span><input type="checkbox" checked={retireOthers} onChange={(e) => setRetireOthers(e.target.checked)} /> Move the {others.length} other active player{others.length === 1 ? '' : 's'} to Alumni: {others.map((p) => p.name).join(', ')}</span></label>}
      <div><button className="btn" disabled={s.busy} onClick={load}>Load roster</button> <span className="muted">{s.msg}</span></div>
    </div>
  );
}

/** One-click import of the old site's inactive list as alumni. Never touches anyone on the active roster. */
function LoadAlumni() {
  const { data } = useData();
  const s = useSaver();
  const byName = new Map(data!.players.map((p) => [nameKey(p.name), p]));
  const rows = INACTIVE_ROSTER.map((r) => ({ r, match: byName.get(nameKey(r.name)) }));
  const todo = rows.filter(({ match }) => !match);
  if (!todo.length) return null;
  const active = rows.filter(({ match }) => match && !match.retired);
  const fill = rows.filter(({ match }) => match?.retired);
  const load = () => s.run(async () => {
    for (const { r, match } of rows) {
      if (match && !match.retired) continue; // back on the active roster: leave them be
      // Existing alumni (e.g. from a stats import) only get blanks filled in; nothing they have is overwritten.
      const p: Player = match
        ? { ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)), ...Object.fromEntries(Object.entries(match).filter(([, v]) => v !== undefined && v !== '')), number: match.number || r.number } as Player
        : { id: newId('p'), ...r, retired: true };
      await save('players', p);
    }
  });
  return (
    <div className="card form hof-fields">
      <b>Load the old site’s inactive players as alumni</b>
      <span className="muted">{INACTIVE_ROSTER.length} players with numbers, positions and whatever height, weight and hometown the old site had (6 have photos). {todo.length} will be added as alumni{fill.length ? `; ${fill.length} alumni already here get blanks filled in` : ''}{active.length ? `; ${active.length} on the current roster are left as they are (${active.map(({ match }) => match!.name).join(', ')})` : ''}. Set retirement years later in each player’s form.</span>
      <div><button className="btn" disabled={s.busy} onClick={load}>Load alumni</button> <span className="muted">{s.msg}</span></div>
    </div>
  );
}

function Players() {
  const { data } = useData();
  const [editing, setEditing] = useState<Player | null>(null);
  const s = useSaver();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p: Player = { ...editing!, altPosition: (String(f.get('altPos')) || undefined) as Player['altPosition'], captain: (String(f.get('captain')) || undefined) as Player['captain'], id: editing!.id, name: String(f.get('name')), number: Number(f.get('number')), position: String(f.get('pos')) as Player['position'], grade: String(f.get('grade')) || undefined, shoots: (String(f.get('shoots')) || undefined) as Player['shoots'], photoUrl: String(f.get('photoUrl')) || undefined, bio: String(f.get('bio')) || undefined, hometown: String(f.get('hometown')) || undefined, height: String(f.get('height')) || undefined, weight: String(f.get('weight')) || undefined, retired: f.get('retired') === 'on' || undefined, retiredYear: f.get('retired') === 'on' ? String(f.get('retiredYear')) || undefined : undefined, hof: f.get('hof') === 'on' || undefined, hofYear: f.get('hof') === 'on' ? String(f.get('hofYear')).trim() || undefined : undefined, hofCitation: f.get('hof') === 'on' ? String(f.get('hofCitation')).trim() || undefined : undefined };
    s.run(async () => { await save('players', p); setEditing(null); });
  };
  // a new player's form sits at the top; an existing player's opens in place, under their row
  const isNew = !!editing && !data!.players.some((x) => x.id === editing.id);
  const form = editing && (
        <form key={editing.id} onSubmit={submit} className="card form"><div className="row">
          <label>#<input name="number" type="number" min="0" defaultValue={editing.number} required /></label>
          <label>Name<input name="name" defaultValue={editing.name} required /></label>
          <label>Position<select name="pos" defaultValue={editing.position}><option value="F">Forward</option><option value="D">Defense</option><option value="G">Goalie</option></select></label>
          <label>Also plays<select name="altPos" defaultValue={editing.altPosition ?? ''}><option value="">–</option><option value="F">Forward</option><option value="D">Defense</option><option value="G">Goalie</option></select></label>
          <label>Captain<select name="captain" defaultValue={editing.captain ?? ''}><option value="">–</option><option value="C">C (captain)</option><option value="A">A (alternate)</option></select></label>
          <label>Shoots<select name="shoots" defaultValue={editing.shoots ?? ''}><option value="">–</option><option>L</option><option>R</option></select></label>
          <label>Grade<input name="grade" defaultValue={editing.grade} /></label>
          <label className="check"><span><input name="retired" type="checkbox" defaultChecked={editing.retired} /> Retired / alumni</span></label>
          <label>Retired year<input name="retiredYear" placeholder="2025" defaultValue={editing.retiredYear} /></label>
        </div>
        <div className="row">
          <label>Hometown<input name="hometown" defaultValue={editing.hometown} /></label>
          <label>Height<input name="height" placeholder={"5'10\""} defaultValue={editing.height} /></label>
          <label>Weight<input name="weight" placeholder="165 lb" defaultValue={editing.weight} /></label>
        </div>
        <div className="row hof-fields">
          <label className="check"><span><input name="hof" type="checkbox" defaultChecked={editing.hof} /> ★ Hall of Fame inductee</span></label>
          <label>Induction year<input name="hofYear" placeholder="2025" defaultValue={editing.hofYear} /></label>
          <label style={{ flex: '3 1 300px' }}>Citation (one or two sentences)<input name="hofCitation" maxLength={300} placeholder="Program's all-time leading scorer and two-time captain." defaultValue={editing.hofCitation} /></label>
        </div>
        <MantoothFields player={editing} />
        <PhotoField player={editing} />
        <label>Bio (blank line = new paragraph)<textarea name="bio" rows={5} defaultValue={editing.bio} /></label>
        <div><button className="btn">Save</button> <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div></form>
  );
  return (
    <>
      <LoadRoster />
      <LoadAlumni />
      <button className="btn" onClick={() => setEditing({ id: newId('p'), name: '', number: 0, position: 'F' })}>+ New player</button> <span className="muted">{s.msg}</span>
      {editing && isNew && form}
      <div className="card flush">{activeFirst(data!.players).map((p) => (
        <div key={p.id}>
        <div className={`admin-row${editing?.id === p.id ? ' editing' : ''}`}><span>#{p.number} {p.name} ({p.position}{p.altPosition ? `/${p.altPosition}` : ''}){p.captain && <span className="tag">{p.captain}</span>}{p.retired && <span className="tag">RETIRED{p.retiredYear ? ` ${p.retiredYear}` : ''}</span>}{p.hof && <span className="tag">★ HOF{p.hofYear ? ` ${p.hofYear}` : ''}</span>}</span>
          <span>{editing?.id === p.id
            ? <button className="btn ghost" onClick={() => setEditing(null)}>Close</button>
            : <button className="btn ghost" onClick={() => setEditing(p)}>Edit</button>} <button className="btn danger" onClick={() => confirm('Delete player?') && s.run(() => remove('players', p.id))}>Delete</button></span></div>
          {editing?.id === p.id && <div className="inline-edit">{form}</div>}
        </div>))}</div>
    </>
  );
}

/**
 * St. Dorothy Mantooth Memorial Award for one player. Writes straight to the Honors list (the one record of
 * winners), so it saves on its own button, separately from the player form. Inputs have no name: not part of the form.
 */
function MantoothFields({ player }: { player: Player }) {
  const { data } = useData();
  const s = useSaver();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [shown, setShown] = useState(player.name);
  const [season, setSeason] = useState('');
  const saved = data!.players.some((p) => p.id === player.id);
  const wins = mantoothWins(player.id, data!.honors, data!.players);
  const section = data!.honors.find(isMantooth);
  const award = () => {
    const text = [shown.trim() || player.name, season.trim()].filter(Boolean).join(' - ');
    s.run(() => save('honors', awardMantooth(data!.honors, { year: year.trim(), text, playerId: player.id })));
  };
  const drop = (e: (typeof wins)[number]) => {
    const hit = section?.entries.find((x) => x === e) ?? section?.entries.find((x) => x.year === e.year && x.text === e.text);
    if (section && hit && confirm(`Remove the ${e.year} Mantooth Award from ${player.name}?`)) s.run(() => save('honors', removeMantooth(section, hit)));
  };
  return (
    // Enter in these boxes awards it; without this the browser would submit (and close) the player form around them
    <fieldset className="mantooth-fields" onKeyDown={(e) => {
      if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
      e.preventDefault();
      if (saved && !s.busy && /^\d{4}$/.test(year.trim())) award();
    }}>
      <legend>★ St. Dorothy Mantooth Memorial Award</legend>
      {wins.length ? <ul>{wins.map((w) => <li key={w.year + w.text}><b>{w.year}</b> {w.text} <button type="button" className="linklike" onClick={() => drop(w)} aria-label={`Remove ${w.year}`}>✕ remove</button></li>)}</ul> : <p className="muted">Not yet awarded.</p>}
      {saved ? (
        <div className="row">
          <label style={{ flex: '0 1 90px' }}>Year<input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" /></label>
          <label>Name as shown<input value={shown} onChange={(e) => setShown(e.target.value)} placeholder={'Eric "Chopsticks" Chang'} /></label>
          <label style={{ flex: '2 1 240px' }}>Season<input value={season} onChange={(e) => setSeason(e.target.value)} placeholder={"Spring 2025 - Fall '25 / Winter '26"} /></label>
          <span style={{ alignSelf: 'end' }}><button type="button" className="btn" disabled={s.busy || !/^\d{4}$/.test(year.trim())} onClick={award}>Award</button> <span className="muted">{s.msg}</span></span>
        </div>
      ) : <p className="muted">Save the new player first, then award it here.</p>}
    </fieldset>
  );
}

function Posts() {
  const { data } = useData();
  const [editing, setEditing] = useState<Post | null>(null);
  const s = useSaver();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const tags = String(f.get('tags')).split(',').map((t) => t.trim()).filter(Boolean);
    const p: Post = { id: editing!.id, title: String(f.get('title')), author: String(f.get('author')), date: String(f.get('date')), body: String(f.get('body')), tags };
    s.run(async () => { await save('posts', p); setEditing(null); });
  };
  return (
    <>
      <button className="btn" onClick={() => setEditing({ id: newId('post-'), title: '', author: '', date: new Date().toISOString().slice(0, 10), body: '' })}>+ New post</button> <span className="muted">{s.msg}</span>
      {editing && (
        <form key={editing.id} onSubmit={submit} className="card form">
          <div className="row"><label>Title<input name="title" defaultValue={editing.title} required /></label><label>Author<input name="author" defaultValue={editing.author} /></label>
            <label>Date<input name="date" type="date" defaultValue={editing.date} required /></label><label>Tags (comma-sep)<input name="tags" defaultValue={editing.tags?.join(', ')} /></label></div>
          <label>Body (blank line = new paragraph)<textarea name="body" rows={10} defaultValue={editing.body} required /></label>
          <div><button className="btn">Publish</button> <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div>
        </form>
      )}
      <div className="card flush">{data!.posts.map((p) => (
        <div key={p.id} className="admin-row"><span>{p.date} — {p.title}</span>
          <span><button className="btn ghost" onClick={() => setEditing(p)}>Edit</button> <button className="btn danger" onClick={() => confirm('Delete post?') && s.run(() => remove('posts', p.id))}>Delete</button></span></div>))}</div>
    </>
  );
}

/** Crops the chosen image to a 480px square JPEG in the browser (keeps uploads small), uploads it, and stores the URL in a hidden input. */

function PhotoField({ player }: { player: Player }) {
  const [url, setUrl] = useState(player.photoUrl ?? '');
  const [state, setState] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    setState('Uploading…');
    try { setUrl(await uploadPhoto(player.id, await toSquareJpeg(file))); setState('Uploaded ✓ — remember to Save'); }
    catch (e) { setState('Error: ' + (e as Error).message); }
  };
  return (
    <div className="photo-field">
      <Avatar player={{ ...player, photoUrl: url || undefined }} size={72} />
      <div>
        <label>Photo<input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
        <small className="muted">{state || 'Any image; it is cropped to a square and shrunk automatically.'}</small>
        <div className="photo-actions">
          <TaggedPhotoPicker player={player} onPicked={(u) => { setUrl(u); setState('Photo set from the gallery ✓ — remember to Save'); }} />
          {url && <button type="button" className="btn ghost" onClick={() => setUrl('')}>Remove photo</button>}
        </div>
      </div>
      <input type="hidden" name="photoUrl" value={url} />
    </div>
  );
}
