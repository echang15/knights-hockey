// Local dev server: same router, JSON-file storage, NO auth. Never deploy this.
import http from 'node:http';
import { promises as fs } from 'node:fs';
import { FileStore } from './store';
import { FilePhotoStore } from './photos';
import { FileGalleryStore } from './gallery';
import { MemoryMembers } from './members';
import type { Role } from '../../shared/types';
import { route } from './router';
import { SEED } from './seed';
import { LogMailer } from './digest';

const file = new URL('../data/db.json', import.meta.url).pathname;
const store = new FileStore(file);
const photos = new FilePhotoStore(new URL('../data/photos', import.meta.url).pathname);
const gallery = new FileGalleryStore(new URL('../data/gallery', import.meta.url).pathname);
const members = new MemoryMembers();
const mailer = new LogMailer(); // local dev: emails print to this terminal
if ((await store.list('players')).length === 0 && !(await fs.stat(file).catch(() => null))) {
  for (const [c, items] of Object.entries(SEED)) for (const i of items) await store.put(c as any, i as any);
  console.log('seeded sample data');
}

http.createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const ch of req) chunks.push(ch as Buffer);
  const body = Buffer.concat(chunks);
  const raw = body.toString();
  // stand-in for the signed S3 upload link (FilePhotoStore.uploadUrl)
  const up = /^\/api\/local-upload\/(audio-[A-Za-z0-9_-]+\.(?:mp3|m4a|wav))$/.exec(req.url ?? '');
  if (up && req.method === 'PUT') {
    await photos.put(up[1], body);
    res.writeHead(200).end();
    return;
  }
  const photo = /^\/photos\/([A-Za-z0-9_-]+\.(jpg|mp3|m4a|wav))$/.exec(req.url ?? '');
  if (photo) {
    const bytes = await fs.readFile(`${photos.dir}/${photo[1]}`).catch(() => null);
    const type = { jpg: 'image/jpeg', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' }[photo[2]]!;
    res.writeHead(bytes ? 200 : 404, { 'content-type': type }).end(bytes ?? undefined);
    return;
  }
  const gfile = /^\/gallery-files\/([A-Za-z0-9_-]+\.jpg)$/.exec(req.url ?? '');
  if (gfile) {
    const bytes = await fs.readFile(`${gallery.dir}/${gfile[1]}`).catch(() => null);
    res.writeHead(bytes ? 200 : 404, { 'content-type': 'image/jpeg' }).end(bytes ?? undefined);
    return;
  }
  if (req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/plain' }).end('Knights Hockey local API (dev only).\nThis is not the website — open http://localhost:5173\nTry /api/games, /api/players, /api/posts\n');
    return;
  }
  // DEV ONLY: pretend to be a role via header so all three access levels can be tried without Cognito.
  const h = String(req.headers['x-dev-role'] ?? 'admin');
  const caller: Role = h === 'player' || h === 'guest' ? h : 'admin';
  const r = await route(req.method ?? 'GET', (req.url ?? '/').split('?')[0], raw ? JSON.parse(raw) : undefined, { store, photos, gallery, members, mailer, caller, email: caller === 'admin' ? 'coach@example.com' : caller === 'player' ? 'parent@example.com' : undefined });
  if (r.type) { res.writeHead(r.status, { 'content-type': r.type }).end(String(r.body)); return; }
  res.writeHead(r.status, { 'content-type': 'application/json' }).end(JSON.stringify(r.body));
}).listen(8787, () => console.log('local api on http://localhost:8787  (site: http://localhost:5173)'));
