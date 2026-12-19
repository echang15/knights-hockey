import { useState } from 'react';
import type { Game, Period, Play, Player } from '../../../shared/types';
import { INFRACTIONS, PENALTY_MINUTES, PERIODS, describePlay, goalTags, linesFromPlays, periodLabel, playerGroups, replacePlay, withSingleGwg } from '../../../shared/plays';
import { newId, save } from '../api';
import { useData } from '../DataContext';
import { opponentOf } from '../../../shared/teams';

/** Who dressed, when the admin hasn't said yet: the players checked in for this game. */
export const defaultPlayed = (game: Game, checkinsIn: string[]) =>
  game.played ?? (game.lines?.length ? game.lines.map((l) => l.playerId) : checkinsIn);

/** A player <select> with the "Checked in" group first, then "Other players". */
function PlayerSelect({ value, onChange, groups, exclude = [], placeholder = '- select player -', disabled }: {
  value: string; onChange: (v: string) => void; groups: { checkedIn: Player[]; others: Player[] };
  exclude?: string[]; placeholder?: string; disabled?: boolean;
}) {
  const opt = (p: Player) => !exclude.includes(p.id) && <option key={p.id} value={p.id}>#{p.number} {p.name}</option>;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      <option value="">{placeholder}</option>
      {groups.checkedIn.length > 0 && <optgroup label="Checked in">{groups.checkedIn.map(opt)}</optgroup>}
      {groups.others.length > 0 && <optgroup label="Other players">{groups.others.map(opt)}</optgroup>}
    </select>
  );
}

/**
 * Admin game form: log Knights goals, penalties and penalty shots one at a time; edit or remove any of them. Each change saves the game straight away
 * (from the stored copy, so unsaved edits elsewhere in the form are untouched) and rebuilds its stat lines.
 */
export function PlayPanel({ game }: { game: Game }) {
  const { data, reload } = useData();
  const stored = data?.games.find((g) => g.id === game.id);
  type Kind = 'goal' | 'penalty' | 'ps' | 'opp';
  const [type, setType] = useState<Kind>('goal');
  const [psScored, setPsScored] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  // the period sticks between plays: set it once per period (starts at the last logged play's period, else the 1st)
  const [period, setPeriod] = useState<Period>(() => [...(data?.games.find((g) => g.id === game.id)?.plays ?? [])].reverse().find((p) => p.period)?.period ?? '1');
  const [flags, setFlags] = useState({ ppg: false, shg: false, gwg: false, gtg: false });
  const flag = (k: keyof typeof flags, on: boolean) => setFlags((f) => ({ ...f, [k]: on, ...(on && k === 'ppg' && { shg: false }), ...(on && k === 'shg' && { ppg: false }) }));
  const [who, setWho] = useState('');
  const [a1, setA1] = useState('');
  const [a2, setA2] = useState('');
  const [infraction, setInfraction] = useState('');
  const [minutes, setMinutes] = useState(2);
  const [served, setServed] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!stored) return <div className="play-panel"><h4>Add a play</h4><p className="muted">Save the game first to log plays.</p></div>;
  const players = data!.players;
  const checkins = data!.checkins;
  const groups = playerGroups(players, stored, checkins);
  const plays = stored.plays ?? [];

  const write = async (next: Play[]) => {
    const inIds = checkins.filter((c) => c.gameId === stored.id && c.status === 'in').map((c) => c.playerId);
    const played = defaultPlayed(stored, inIds);
    const result = stored.status === 'final' && stored.ourScore != null && stored.theirScore != null ? { our: stored.ourScore, their: stored.theirScore, decision: stored.decision } : undefined;
    await save('games', { ...stored, plays: next, played, lines: linesFromPlays(next, played, stored.goalies ?? [], stored.skaters ?? [], result) });
    await reload();
  };
  const run = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true); setErr('');
    try { await fn(); after?.(); } catch (e) { setErr((e as Error).message); } // on failure the choices stay, ready to retry
    setBusy(false);
  };
  const ready = type === 'opp' ? true : type === 'penalty' ? !!who && !!infraction : !!who;
  const oppName = opponentOf(stored, data!.teams).name;
  const reset = () => { setEditingId(null); setWho(''); setA1(''); setA2(''); setInfraction(''); setMinutes(2); setServed(''); setPsScored(true); setFlags({ ppg: false, shg: false, gwg: false, gtg: false }); };
  const submit = () => {
    const on = Object.fromEntries(Object.entries(flags).filter(([, v]) => v));
    const id = editingId ?? newId('pl');
    const play: Play = type === 'opp' ? { id, type: 'oppgoal', period } : type === 'goal' ? { id, type: 'goal', scorer: who, period, ...(a1 && { a1 }), ...(a1 && a2 && { a2 }), ...on }
      : type === 'ps' ? (psScored ? { id, type: 'goal', scorer: who, period, ps: true, ...on } : { id, type: 'psmiss', shooter: who, period })
      : { id, type: 'penalty', player: who, period, infraction, minutes, servedBy: served || who };
    const next = editingId ? replacePlay(plays, play) : play.type === 'goal' && play.gwg ? withSingleGwg([...plays, play], play.id) : [...plays, play];
    run(() => write(next), reset);
  };
  /** Load a logged play back into the form; saving replaces it in place. */
  const startEdit = (p: Play) => {
    reset(); setEditingId(p.id); if (p.period) setPeriod(p.period);
    if (p.type === 'penalty') { setType('penalty'); setWho(p.player); setInfraction(p.infraction); setMinutes(p.minutes); setServed(p.servedBy && p.servedBy !== p.player ? p.servedBy : ''); }
    else if (p.type === 'psmiss') { setType('ps'); setPsScored(false); setWho(p.shooter); }
    else if (p.type === 'oppgoal') setType('opp');
    else { setType(p.ps ? 'ps' : 'goal'); setWho(p.scorer); setA1(p.a1 ?? ''); setA2(p.a2 ?? ''); setFlags({ ppg: !!p.ppg, shg: !!p.shg, gwg: !!p.gwg, gtg: !!p.gtg }); }
  };
  const removePlay = (p: Play) => { if (confirm('Remove this play?')) run(() => write(plays.filter((x) => x.id !== p.id)), () => { if (p.id === editingId) reset(); }); };
  const goalFlags = <div className="goal-flags">{([['gwg', 'Game-winning goal'], ['gtg', 'Game-tying goal'], ['ppg', 'Power-play goal'], ['shg', 'Shorthanded goal']] as const).map(([k, label]) => (
    <label key={k} className="check"><span><input type="checkbox" checked={flags[k]} onChange={(e) => flag(k, e.target.checked)} /> {label}</span></label>))}</div>;

  return (
    <div className="play-panel">
      <h4>{editingId ? 'Edit play' : 'Add a play'}</h4>
      <div className="seg play-type">{([['goal', 'Goal'], ['penalty', 'Penalty'], ['ps', 'Penalty shot'], ['opp', `${oppName} goal`]] as const).map(([t, label]) => (
        <button type="button" key={t} className={type === t ? 'on' : ''} onClick={() => setType(t)}>{label}</button>))}</div>
      <label className="period-pick">Period<select value={period} onChange={(e) => setPeriod(e.target.value as Period)}>{PERIODS.map((p) => <option key={p} value={p}>{periodLabel(p)}</option>)}</select></label>
      {type === 'goal' ? (
        <>
        <div className="row">
          <label>Scorer<PlayerSelect value={who} onChange={(v) => { setWho(v); if (v === a1) setA1(''); if (v === a2) setA2(''); }} groups={groups} /></label>
          <label>1st assist<PlayerSelect value={a1} onChange={(v) => { setA1(v); if (!v || v === a2) setA2(''); }} groups={groups} exclude={[who]} placeholder="- none -" /></label>
          <label>2nd assist<PlayerSelect value={a2} onChange={setA2} groups={groups} exclude={[who, a1]} placeholder="- none -" disabled={!a1} /></label>
        </div>
        {goalFlags}
        </>
      ) : type === 'opp' ? (
        <p className="muted opp-goal-note">A goal against, for the score by period. Pick the period above; it doesn’t count toward anyone’s stats.</p>
      ) : type === 'ps' ? (
        <>
        <div className="row">
          <label>Shooter<PlayerSelect value={who} onChange={setWho} groups={groups} /></label>
          <div className="seg ps-result" role="group" aria-label="Penalty shot result">
            <button type="button" className={psScored ? 'on' : ''} onClick={() => setPsScored(true)}>Scored</button>
            <button type="button" className={!psScored ? 'on' : ''} onClick={() => setPsScored(false)}>No goal</button>
          </div>
        </div>
        {psScored && goalFlags}
        </>
      ) : (
        <div className="row">
          <label>Player<PlayerSelect value={who} onChange={setWho} groups={groups} /></label>
          <label>Infraction<select value={infraction} onChange={(e) => setInfraction(e.target.value)}><option value="">- select -</option>{INFRACTIONS.map((i) => <option key={i}>{i}</option>)}</select></label>
          <label>Minutes<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{PENALTY_MINUTES.map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
          <label>Served by<PlayerSelect value={served} onChange={setServed} groups={groups} placeholder="- same player -" /></label>
        </div>
      )}
      <div className="play-actions">
        <button type="button" className="btn add-play" disabled={!ready || busy} onClick={submit}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Add play'}</button>
        {editingId && <button type="button" className="btn ghost" disabled={busy} onClick={reset}>Cancel edit</button>}
      </div>
      {err && <p className="error">Couldn’t save: {err}</p>}
      <ol className="play-log">
        {plays.length === 0 && <li className="muted">No plays logged yet.</li>}
        {plays.map((p) => (
          <li key={p.id} className={`play ${p.type}${p.id === editingId ? ' editing' : ''}`}><span><small className="play-period">{p.period ? periodLabel(p.period) : '—'}</small> {p.type === 'oppgoal' ? `${oppName} goal` : describePlay(p, players)}{goalTags(p).map((t) => <span key={t} className="tag goal-tag">{t}</span>)}</span>
            <span className="play-btns"><button type="button" className="play-edit" title="Edit this play" aria-label="Edit this play" disabled={busy} onClick={() => startEdit(p)}>Edit</button>
            <button type="button" className="play-x" title="Remove this play" aria-label="Remove this play" disabled={busy} onClick={() => removePlay(p)}>✕</button></span></li>
        ))}
      </ol>
    </div>
  );
}
