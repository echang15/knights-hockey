import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Player, TaggedPhoto } from '../../../shared/types';
import { taggedPhotos, uploadPhoto } from '../api';
import { initialSquare, moveSquare, zoomSquare, type Square } from '../crop';

const OUT = 480; // same size as an uploaded profile photo

/** Load a gallery image (a signed, cross-origin link) so a canvas may read it. */
async function loadBitmap(url: string): Promise<ImageBitmap> {
  const r = await fetch(url, { mode: 'cors', cache: 'no-store' });
  if (!r.ok) throw new Error(`could not load the photo (${r.status})`);
  return createImageBitmap(await r.blob());
}

/**
 * Admin player form: pick one of the gallery photos this player is tagged in, frame a square on them,
 * and use it as their profile photo. The crop is uploaded like any profile photo; `onPicked` gets its URL.
 */
export function TaggedPhotoPicker({ player, onPicked }: { player: Player; onPicked: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [photos, setPhotos] = useState<TaggedPhoto[] | null>(null);
  const [err, setErr] = useState('');
  const [chosen, setChosen] = useState<{ bmp: ImageBitmap; sq: Square } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && !photos) taggedPhotos(player.id).then(setPhotos, (e) => setErr((e as Error).message));
  }, [open, photos, player.id]);

  const choose = async (p: TaggedPhoto) => {
    setErr(''); setBusy(true);
    try { const bmp = await loadBitmap(p.url); setChosen({ bmp, sq: initialSquare(bmp.width, bmp.height) }); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const use = async () => {
    if (!chosen) return;
    setBusy(true); setErr('');
    try {
      const { bmp, sq } = chosen;
      const c = document.createElement('canvas'); c.width = c.height = OUT;
      c.getContext('2d')!.drawImage(bmp, sq.x, sq.y, sq.size, sq.size, 0, 0, OUT, OUT);
      onPicked(await uploadPhoto(player.id, c.toDataURL('image/jpeg', 0.85).split(',')[1]));
      setChosen(null); setOpen(false);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  if (!open) return <button type="button" className="btn ghost" onClick={() => setOpen(true)}>Choose from tagged photos</button>;
  return (
    <div className="tag-picker">
      {chosen ? (
        <>
          <Cropper chosen={chosen} onChange={(sq) => setChosen({ ...chosen, sq })} />
          <label className="tag-picker-zoom">Zoom<input type="range" min="10" max="100" value={Math.round((chosen.sq.size / Math.min(chosen.bmp.width, chosen.bmp.height)) * 100)}
            onChange={(e) => setChosen({ ...chosen, sq: zoomSquare(chosen.sq, Number(e.target.value) / 100, chosen.bmp.width, chosen.bmp.height) })} /></label>
          <small className="muted">Drag the square onto {player.name.split(' ')[0]}’s face.</small>
          <div><button type="button" className="btn" disabled={busy} onClick={use}>{busy ? 'Saving…' : 'Use this photo'}</button> <button type="button" className="btn ghost" onClick={() => setChosen(null)}>Back</button></div>
        </>
      ) : (
        <>
          {!photos && !err && <small className="muted">Loading tagged photos…</small>}
          {photos?.length === 0 && <small className="muted">No gallery photos are tagged with {player.name} yet. Tag them from a photo in the gallery.</small>}
          {!!photos?.length && <div className="tag-picker-grid">{photos.map((p) => (
            <button type="button" key={p.id} disabled={busy} onClick={() => choose(p)} title={`${p.albumTitle}${p.caption ? ' · ' + p.caption : ''}`}><img src={p.thumbUrl} alt="" loading="lazy" /></button>))}</div>}
          <div><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Close</button></div>
        </>
      )}
      {err && <small className="error">Error: {err}</small>}
    </div>
  );
}

/** The photo with a draggable square on it; works in the photo's own pixels via crop.ts. */
function Cropper({ chosen, onChange }: { chosen: { bmp: ImageBitmap; sq: Square }; onChange: (sq: Square) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const { bmp, sq } = chosen;
  useEffect(() => {
    const c = canvas.current!; const k = Math.min(1, 560 / bmp.width);
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d')!;
    x.drawImage(bmp, 0, 0, c.width, c.height);
    x.fillStyle = 'rgba(0,0,0,.55)';
    x.beginPath(); x.rect(0, 0, c.width, c.height); x.rect(sq.x * k, sq.y * k, sq.size * k, sq.size * k); x.fill('evenodd');
    x.strokeStyle = '#feb81c'; x.lineWidth = 3; x.strokeRect(sq.x * k, sq.y * k, sq.size * k, sq.size * k);
  }, [bmp, sq]);
  const scale = () => bmp.width / canvas.current!.getBoundingClientRect().width; // screen px -> photo px
  const down = (e: PointerEvent<HTMLCanvasElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const k = scale();
    onChange(moveSquare(sq, (e.clientX - drag.current.x) * k, (e.clientY - drag.current.y) * k, bmp.width, bmp.height));
    drag.current = { x: e.clientX, y: e.clientY };
  };
  return <canvas ref={canvas} className="tag-picker-crop" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />;
}
