import { useState, type FormEvent } from 'react';
import type { Player } from '../../../shared/types';
import { updateMyProfile, uploadPhoto } from '../api';
import { useData } from '../DataContext';
import { toSquareJpeg } from '../image';
import { TaggedPhotoPicker } from './TaggedPhotoPicker';

/** On your own player page (signed in, account linked to you): change your photo and bio. */
export function EditMyProfile({ p }: { p: Player }) {
  const { data, reload } = useData();
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState(p.photoUrl ?? '');
  const [state, setState] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data?.me || data.me.playerId !== p.id) return null; // only your own page
  const pick = async (file?: File) => {
    if (!file) return;
    setState('Uploading…');
    try { setPhoto(await uploadPhoto(p.id, await toSquareJpeg(file))); setState('Photo ready — click Save'); }
    catch (e) { setState('Error: ' + (e as Error).message); }
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateMyProfile({ bio: String(new FormData(e.currentTarget).get('bio') ?? ''), photoUrl: photo });
      await reload(); setOpen(false); setState('');
    } catch (err) { setState('Error: ' + (err as Error).message); }
    setBusy(false);
  };
  if (!open) return <button type="button" className="btn edit-profile-btn" onClick={() => { setPhoto(p.photoUrl ?? ''); setOpen(true); }}>Edit my profile</button>;
  return (
    <form onSubmit={submit} className="card form edit-profile">
      <b>Your profile</b>
      <div className="photo-field">
        {photo ? <img src={photo} alt="" className="edit-profile-photo" /> : <span className="edit-profile-photo ph">{p.number}</span>}
        <div>
          <label>Photo<input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
          <small className="muted">{state || 'Any image; it’s cropped to a square automatically.'}</small>
          <div className="photo-actions">
            <TaggedPhotoPicker player={p} onPicked={(u) => { setPhoto(u); setState('Photo ready — click Save'); }} />
            {photo && <button type="button" className="btn ghost" onClick={() => setPhoto('')}>Remove photo</button>}
          </div>
        </div>
      </div>
      <label>Bio (blank line = new paragraph)<textarea name="bio" rows={6} maxLength={2000} defaultValue={p.bio} placeholder="Where you're from, how you found the Knights, your best (or worst) hockey moment…" /></label>
      <div><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button> <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}
