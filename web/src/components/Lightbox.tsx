import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MediaView, Player } from '../../../shared/types';

/** Admin checklist for who is in a photo. Active players first, then alumni. */
function TagPicker({ players, initial, onSave, onCancel }: { players: Player[]; initial: string[]; onSave: (tags: string[]) => void; onCancel: () => void }) {
  const [on, setOn] = useState(new Set(initial));
  const [q, setQ] = useState('');
  const shown = players.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || String(p.number) === q)
    .sort((a, b) => Number(!!a.retired) - Number(!!b.retired) || a.number - b.number);
  const flip = (id: string) => setOn((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <div className="tag-picker">
      <input placeholder="Find a player…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="tag-list">{shown.map((p) => (
        <label key={p.id} className={on.has(p.id) ? 'on' : ''}><input type="checkbox" checked={on.has(p.id)} onChange={() => flip(p.id)} /> <b>#{p.number}</b> {p.name}{p.retired && <small className="muted"> · alum</small>}</label>
      ))}</div>
      <div><button className="btn" onClick={() => onSave([...on])}>Save tags ({on.size})</button> <button className="btn ghost" onClick={onCancel}>Cancel</button></div>
    </div>
  );
}

export function Lightbox({ items, index, onIndex, onClose, onDelete, onCaption, players, onTags }: {
  items: MediaView[]; index: number; onIndex: (i: number) => void; onClose: () => void;
  onDelete?: (m: MediaView) => void; onCaption?: (m: MediaView) => void;
  /** To show who is tagged in each photo. */
  players?: Player[];
  /** Admins: save the players tagged in a photo. */
  onTags?: (m: MediaView, tags: string[]) => Promise<void>;
}) {
  const m = items[index];
  const [tagging, setTagging] = useState(false);
  useEffect(() => setTagging(false), [index]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [index, items.length, onIndex, onClose]);
  if (!m) return null;
  const tagged = (m.tags ?? []).map((id) => players?.find((p) => p.id === id)).filter((p): p is Player => !!p);
  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-modal>
      <button className="lb-close" onClick={onClose} aria-label="Close">×</button>
      {index > 0 && <button className="lb-nav prev" onClick={(e) => { e.stopPropagation(); onIndex(index - 1); }} aria-label="Previous">‹</button>}
      {index < items.length - 1 && <button className="lb-nav next" onClick={(e) => { e.stopPropagation(); onIndex(index + 1); }} aria-label="Next">›</button>}
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={m.url} alt={m.caption ?? ''} />
        <figcaption>
          <span>{m.caption ?? <i className="muted">No caption</i>}</span>
          <small className="muted">{index + 1} / {items.length}</small>
          {onCaption && <button className="btn ghost" onClick={() => onCaption(m)}>Edit caption</button>}
          {onTags && players && !tagging && <button className="btn ghost" onClick={() => setTagging(true)}>Tag players</button>}
          {onDelete && <button className="btn danger" onClick={() => onDelete(m)}>Delete photo</button>}
        </figcaption>
        {tagged.length > 0 && !tagging && (
          <p className="lb-tags"><span className="muted">In this photo:</span> {tagged.map((p) => <Link key={p.id} to={`/player/${p.id}`} onClick={onClose}>#{p.number} {p.name}</Link>)}</p>
        )}
        {tagging && players && onTags && <TagPicker players={players} initial={m.tags ?? []} onCancel={() => setTagging(false)} onSave={async (t) => { await onTags(m, t); setTagging(false); }} />}
      </figure>
    </div>
  );
}
