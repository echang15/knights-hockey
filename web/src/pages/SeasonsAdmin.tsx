import { useState, type FormEvent } from 'react';
import type { Season } from '../../../shared/types';
import { calendarSeason, seasonFor, seasonStatus } from '../../../shared/seasons';
import { useData } from '../DataContext';
import { newId, remove, save } from '../api';
import { fmtDate } from '../stats';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Admin → Seasons: name a season and give it a start date. Games fall into the season whose start is the latest
 * on or before their date (shared/seasons.ts), so starting a new season is all it takes to switch the site over.
 */
export default function SeasonsAdmin() {
  const { data, reload } = useData();
  const { seasons, games } = data!;
  const [editing, setEditing] = useState<Season | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok = 'Saved ✓') => {
    setBusy(true);
    try { await fn(); await reload(); setMsg(ok); setEditing(null); } catch (e) { setMsg('Error: ' + (e as Error).message); }
    setBusy(false);
  };
  const list = [...seasons].sort((a, b) => b.start.localeCompare(a.start));
  // which season a date belongs to, by id (two seasons may share a name)
  const seasonIdFor = (iso: string) => list.find((x) => x.start <= iso.slice(0, 10))?.id;
  const count = (s: Season) => games.filter((g) => seasonIdFor(g.date) === s.id).length;
  const isNew = !!editing && !seasons.some((s) => s.id === editing.id);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() => save('seasons', { id: editing!.id, name: String(f.get('name')).trim(), start: String(f.get('start')) }));
  };
  const del = (s: Season) => {
    const rest = seasons.filter((x) => x.id !== s.id);
    const n = count(s);
    // where its games go: the season before it, else the calendar season of its start date
    const into = n ? seasonFor(s.start, rest) : '';
    const where = rest.some((x) => x.name === into) ? into : `the calendar season (${calendarSeason(s.start)})`;
    if (confirm(`Delete ${s.name}?${n ? ` Its ${n} game${n === 1 ? '' : 's'} will move to ${where}.` : ''}`)) run(() => remove('seasons', s.id), 'Deleted ✓');
  };
  const form = (s: Season) => (
    <form key={s.id} onSubmit={submit} className="card form season-form">
      <div className="row">
        <label style={{ flex: '2 1 260px' }}>Season name<input name="name" defaultValue={s.name} maxLength={60} placeholder="Spring 2027" required autoFocus /></label>
        <label>Starts<input name="start" type="date" defaultValue={s.start} required /></label>
      </div>
      <small className="muted">Games on or after this date go into this season, until the next season starts.</small>
      <div><button className="btn" disabled={busy}>{isNew ? 'Start season' : 'Save'}</button> <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div>
    </form>
  );
  return (
    <>
      <button className="btn" onClick={() => setEditing({ id: newId('s'), name: '', start: today() })}>+ Start new season</button> <span className="muted">{msg}</span>
      {editing && isNew && form(editing)}
      <div className="card flush">
        {list.length === 0 && <div className="admin-row muted">No seasons yet. Until you start one, games are grouped by calendar year (Aug–Jul).</div>}
        {list.map((s) => {
          const status = seasonStatus(s, seasons, today());
          return (
            <div key={s.id}>
              <div className={`admin-row${editing?.id === s.id ? ' editing' : ''}`}>
                <span><b>{s.name}</b> <span className="muted">starts {fmtDate(s.start + 'T12:00', { month: 'short', day: 'numeric', year: 'numeric' })} · {count(s)} game{count(s) === 1 ? '' : 's'}</span> <span className={`tag season-${status}`}>{status.toUpperCase()}</span></span>
                <span>{editing?.id === s.id
                  ? <button className="btn ghost" onClick={() => setEditing(null)}>Close</button>
                  : <button className="btn ghost" onClick={() => setEditing(s)}>Edit</button>} <button className="btn danger" disabled={busy} onClick={() => del(s)}>Delete</button></span>
              </div>
              {editing?.id === s.id && <div className="inline-edit">{form(editing)}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}
