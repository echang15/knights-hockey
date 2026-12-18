import { useState, type FormEvent } from 'react';
import type { HonorSection } from '../../../shared/types';
import { OLD_SITE_HONORS, honorId, keepLinks, parseEntries, parseHonors } from '../../../shared/honors';
import { useData } from '../DataContext';
import { remove, save } from '../api';

const STYLES: [HonorSection['style'], string][] = [
  ['list', 'List: year + text'],
  ['banners', 'Championship banners'],
  ['clubs', 'Club banners (one per member, e.g. 300 Club)'],
  ['featured', 'Featured award (gold showcase)'],
  ['moments', 'Story cards ("Great moments")'],
];
const toText = (s: HonorSection) => s.entries.map((e) => (e.year ? `${e.year} - ${e.text}` : e.text)).join('\n');

/** Admin → Honors: edit the Honors & Awards page section by section, or load/paste a whole page of text. */
export default function HonorsAdmin() {
  const { data, reload } = useData();
  const honors = data!.honors;
  const [editing, setEditing] = useState<HonorSection | null>(null);
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok = 'Saved ✓') => {
    setBusy(true);
    try { await fn(); await reload(); setMsg(ok); } catch (e) { setMsg('Error: ' + (e as Error).message); }
    setBusy(false);
  };
  const addAll = (sections: Omit<HonorSection, 'id'>[]) => run(async () => {
    const taken = new Set(honors.map((h) => h.id));
    const start = honors.length ? Math.max(...honors.map((h) => h.order)) + 1 : 0;
    for (const [i, s] of sections.entries()) await save('honors', { ...s, id: honorId(s.title, taken), order: start + i });
    setPaste('');
  }, `Added ${sections.length} section${sections.length === 1 ? '' : 's'} ✓`);

  const move = (i: number, d: -1 | 1) => {
    const a = honors[i], b = honors[i + d];
    if (!a || !b) return;
    run(async () => { await save('honors', { ...a, order: b.order }); await save('honors', { ...b, order: a.order === b.order ? a.order + d : a.order }); }, 'Reordered ✓');
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s: HonorSection = {
      id: editing!.id, order: editing!.order, title: String(f.get('title')).trim(), style: String(f.get('style')) as HonorSection['style'],
      note: String(f.get('note')).trim() || undefined, entries: keepLinks(editing!.entries, parseEntries(String(f.get('entries')))),
    };
    run(async () => { await save('honors', s); setEditing(null); });
  };

  const parsed = paste.trim() ? parseHonors(paste) : [];
  const oldSite = parseHonors(OLD_SITE_HONORS);
  const nextOrder = honors.length ? Math.max(...honors.map((h) => h.order)) + 1 : 0;

  return (
    <>
      {honors.length === 0 && (
        <div className="card form hof-fields">
          <b>Bring over the old team site’s Awards &amp; Honors</b>
          <span className="muted">{oldSite.length} sections, including the St. Dorothy Mantooth Memorial Award, championships, scoring champions, the Belt / Wrench and Great Moments. You can edit anything afterwards.</span>
          <div><button className="btn" disabled={busy} onClick={() => addAll(oldSite)}>Load old-site honors</button></div>
        </div>
      )}
      <button className="btn" onClick={() => setEditing({ id: honorId('new section ' + Date.now().toString(36), new Set()), title: '', style: 'list', order: nextOrder, entries: [] })}>+ New section</button> <span className="muted">{msg}</span>

      {editing && (
        <form key={editing.id} onSubmit={submit} className="card form">
          <div className="row">
            <label style={{ flex: '3 1 300px' }}>Title<input name="title" defaultValue={editing.title} required maxLength={120} placeholder="The St. Dorothy Mantooth Memorial Award" /></label>
            <label>Shown as<select name="style" defaultValue={editing.style}>{STYLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          <label>Note (optional, shown under the title)<textarea name="note" rows={2} defaultValue={editing.note} maxLength={1000} /></label>
          <label>Entries — one per line, starting with the year: <code>2024 - Tim Lagundo - Spring 2024</code><textarea name="entries" rows={12} defaultValue={toText(editing)} spellCheck={false} style={{ fontFamily: 'monospace', fontSize: 13 }} /></label>
          <div><button className="btn" disabled={busy}>Save section</button> <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div>
        </form>
      )}

      <div className="card flush">{honors.map((s, i) => (
        <div key={s.id} className="admin-row">
          <span><b>{s.title}</b> <span className="tag">{s.style.toUpperCase()}</span> <small className="muted">{s.entries.length} entr{s.entries.length === 1 ? 'y' : 'ies'}</small></span>
          <span className="link-edit">
            <button className="btn ghost" title="Move up" disabled={busy || i === 0} onClick={() => move(i, -1)}>▲</button>
            <button className="btn ghost" title="Move down" disabled={busy || i === honors.length - 1} onClick={() => move(i, 1)}>▼</button>
            <button className="btn ghost" onClick={() => setEditing(s)}>Edit</button>
            <button className="btn danger" onClick={() => confirm(`Delete “${s.title}”?`) && run(() => remove('honors', s.id), 'Deleted ✓')}>Delete</button>
          </span>
        </div>))}
        {honors.length === 0 && <div className="admin-row muted">No sections yet.</div>}
      </div>

      <h3 className="sect">Paste a whole page</h3>
      <div className="card form">
        <span className="muted">Paste text laid out like the old site: a heading line for each award, then one <code>YEAR - …</code> line per entry. New sections are added after the existing ones.</span>
        <textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} spellCheck={false} style={{ fontFamily: 'monospace', fontSize: 13 }} placeholder={'Keg Cup Finalist\n2022 - 2nd Place Finish - Loss to the Yetis in the Final'} />
        {parsed.length > 0 && <>
          <span className="muted">Found: {parsed.map((s) => `${s.title} (${s.entries.length})`).join(' · ')}</span>
          <div><button className="btn" disabled={busy} onClick={() => addAll(parsed)}>Add {parsed.length} section{parsed.length === 1 ? '' : 's'}</button></div>
        </>}
      </div>
    </>
  );
}
