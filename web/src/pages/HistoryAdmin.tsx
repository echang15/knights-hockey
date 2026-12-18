import { useState, type FormEvent } from 'react';
import type { HistorySeason } from '../../../shared/types';
import { OLD_SITE_HISTORY, gamesText, parseGames, recordOf } from '../../../shared/history';
import { honorId } from '../../../shared/honors';
import { useData } from '../DataContext';
import { pageText } from '../../../shared/content';
import { remove, save, uploadPhoto } from '../api';

/** Shrink a team photo to at most 1000px wide (keeping its shape) and return base64 JPEG. */
async function toTeamJpeg(file: File, maxW = 1000): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxW / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

/** An editable text block (shared/content.ts holds the defaults). */
function PageTextEditor({ id, label }: { id: string; label: string }) {
  const { data, reload } = useData();
  const t = pageText(id, data!.content);
  const [msg, setMsg] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try { await save('content', { id, title: String(f.get('title')).trim(), body: String(f.get('body')).trim() }); await reload(); setMsg('Saved ✓'); }
    catch (err) { setMsg('Error: ' + (err as Error).message); }
  };
  return (
    <form onSubmit={submit} className="card form">
      <b>{label}</b>
      <label>Headline<input name="title" defaultValue={t.title} maxLength={160} /></label>
      <label>Text (blank line = new paragraph; the first paragraph is shown larger)<textarea name="body" rows={9} defaultValue={t.body} required /></label>
      <div><button className="btn">Save text</button> <span className="muted">{msg}</span></div>
    </form>
  );
}

/** Admin → About: the championship seasons shown on the About the Knights page. */
export default function HistoryAdmin() {
  const { data, reload } = useData();
  const history = data!.history;
  const [editing, setEditing] = useState<HistorySeason | null>(null);
  const [photo, setPhoto] = useState('');
  const [photoState, setPhotoState] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok = 'Saved ✓') => {
    setBusy(true);
    try { await fn(); await reload(); setMsg(ok); } catch (e) { setMsg('Error: ' + (e as Error).message); }
    setBusy(false);
  };
  const loadOld = () => run(async () => {
    const taken = new Set(history.map((h) => h.id));
    const start = history.length ? Math.max(...history.map((h) => h.order)) + 1 : 0;
    for (const [i, s] of OLD_SITE_HISTORY.entries()) await save('history', { ...s, id: honorId(s.title, taken), order: start + i });
  }, `Added ${OLD_SITE_HISTORY.length} seasons ✓`);
  const edit = (s: HistorySeason | null) => { setEditing(s); setPhoto(s?.photoUrl ?? ''); setPhotoState(''); };
  const move = (i: number, d: -1 | 1) => {
    const a = history[i], b = history[i + d];
    if (!a || !b) return;
    run(async () => { await save('history', { ...a, order: b.order }); await save('history', { ...b, order: a.order === b.order ? a.order + d : a.order }); }, 'Reordered ✓');
  };
  const pick = async (file?: File) => {
    if (!file || !editing) return;
    setPhotoState('Uploading…');
    try { setPhoto(await uploadPhoto(editing.id, await toTeamJpeg(file))); setPhotoState('Uploaded ✓ — remember to Save'); }
    catch (e) { setPhotoState('Error: ' + (e as Error).message); }
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const opt = (k: string) => String(f.get(k)).trim() || undefined;
    const s: HistorySeason = { id: editing!.id, order: editing!.order, title: String(f.get('title')).trim(), subtitle: opt('subtitle'), caption: opt('caption'), photoUrl: photo || undefined, games: parseGames(String(f.get('games'))) };
    run(async () => { await save('history', s); edit(null); });
  };
  const nextOrder = history.length ? Math.max(...history.map((h) => h.order)) + 1 : 0;

  return (
    <>
      <PageTextEditor id="who-we-are" label="“Who we are” (top of the About page)" />
      <PageTextEditor id="hall-of-fame-intro" label="Hall of Fame introduction (top of the Hall of Fame page)" />
      <PageTextEditor id="honors-intro" label="Honors & Awards introduction" />
      <PageTextEditor id="moments-intro" label="Great Moments introduction" />
      <PageTextEditor id="alumni-intro" label="Alumni introduction" />
      {history.length === 0 && (
        <div className="card form hof-fields">
          <b>Bring over the old team site’s About page</b>
          <span className="muted">{OLD_SITE_HISTORY.length} championship seasons from 2009 to 2024-25, with team photos, who’s in them, and every game result. You can edit anything afterwards.</span>
          <div><button className="btn" disabled={busy} onClick={loadOld}>Load old-site About page</button></div>
        </div>
      )}
      <button className="btn" onClick={() => edit({ id: honorId('season ' + Date.now().toString(36), new Set()), title: '', order: nextOrder, games: [] })}>+ New season</button> <span className="muted">{msg}</span>

      {editing && (
        <form key={editing.id} onSubmit={submit} className="card form">
          <div className="row">
            <label style={{ flex: '3 1 300px' }}>Title<input name="title" defaultValue={editing.title} required maxLength={160} placeholder="2025 Summer Season Champions!" /></label>
            <label style={{ flex: '2 1 200px' }}>Final / subtitle (optional)<input name="subtitle" defaultValue={editing.subtitle} maxLength={300} placeholder="Defeated Stars 8-2" /></label>
          </div>
          <div className="photo-field">
            {photo ? <img src={photo} alt="" style={{ width: 160, borderRadius: 4 }} /> : <span className="muted">No photo</span>}
            <div>
              <label>Team photo<input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
              <small className="muted">{photoState || 'Any image; it is shrunk automatically.'}</small>
              {photo && <button type="button" className="btn ghost" onClick={() => setPhoto('')}>Remove photo</button>}
            </div>
          </div>
          <label>Photo caption — who’s in it (player names become links)<textarea name="caption" rows={4} defaultValue={editing.caption} maxLength={2000} /></label>
          <label>Games — one per line: <code>Date | Time | Opponent | Result</code>, e.g. <code>Sun 6/14 | 9:15 PM | Stars | W 6-3</code><textarea name="games" rows={12} defaultValue={gamesText(editing.games)} spellCheck={false} style={{ fontFamily: 'monospace', fontSize: 13 }} /></label>
          <div><button className="btn" disabled={busy}>Save season</button> <button type="button" className="btn ghost" onClick={() => edit(null)}>Cancel</button></div>
        </form>
      )}

      <div className="card flush">{history.map((s, i) => {
        const r = recordOf(s.games);
        return (
          <div key={s.id} className="admin-row">
            <span><b>{s.title}</b> <span className="muted">· {s.games.length} games · {r.w}-{r.l}{s.photoUrl ? ' · photo' : ''}</span></span>
            <span className="nowrap">
              <button className="btn ghost" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up">▲</button>
              <button className="btn ghost" disabled={busy || i === history.length - 1} onClick={() => move(i, 1)} aria-label="Move down">▼</button>
              <button className="btn ghost" onClick={() => edit(s)}>Edit</button>
              <button className="btn ghost" disabled={busy} onClick={() => confirm(`Delete “${s.title}”?`) && run(() => remove('history', s.id), 'Deleted ✓')}>Delete</button>
            </span>
          </div>
        );
      })}</div>
    </>
  );
}
