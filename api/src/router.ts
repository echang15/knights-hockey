import { randomUUID } from 'node:crypto';
import type { Album, AlbumDetail, AlbumSummary, Collection, Game, Media, MediaView, Me, Member, Player, Role, SeasonStat, TaggedPhoto, Team } from '../../shared/types';
import { calendarFeed } from '../../shared/ics';
import { opponentOf } from '../../shared/teams';
import type { Store } from './store';
import type { PhotoStore } from './photos';
import type { GalleryStore } from './gallery';
import { MemberExistsError, type MemberStore } from './members';
import { allLinks, linkFor, linkId } from './links';
import { sendGameDayDigest, type Mailer } from './digest';

/** A response: JSON `body`, or raw text when `type` is set (e.g. the calendar feed). */
export interface Res { status: number; body: unknown; type?: string }
/** Everything a request handler needs. `caller` is derived from verified Cognito groups, never from the request body. */
export interface Ctx { store: Store; photos: PhotoStore; gallery: GalleryStore; members: MemberStore; caller: Role; email?: string; mailer?: Mailer }

/** Collections served by the generic public-read / admin-write routes. Gallery data is deliberately NOT here. */
const COLLECTIONS: Collection[] = ['players', 'teams', 'seasons', 'content', 'games', 'posts', 'checkins', 'seasonstats', 'honors', 'history'];
const ID = /^[A-Za-z0-9_-]{1,80}$/;

export function validate(c: Collection, b: any): string | null {
  if (!b || typeof b !== 'object') return 'body must be an object';
  if (c === 'players' && (typeof b.name !== 'string' || !b.name || !['F', 'D', 'G'].includes(b.position))) return 'player needs name and position F/D/G';
  if (c === 'players' && b.altPosition !== undefined && !['F', 'D', 'G'].includes(b.altPosition)) return 'second position must be F/D/G';
  if (c === 'players' && b.captain !== undefined && !['C', 'A'].includes(b.captain)) return 'captain must be C or A';
  if (c === 'players' && b.hofCitation !== undefined && (typeof b.hofCitation !== 'string' || b.hofCitation.length > 300)) return 'Hall of Fame citation must be 300 characters or less';
  if (c === 'games' && (typeof b.opponent !== 'string' || !b.opponent || typeof b.date !== 'string')) return 'game needs opponent and date';
  if (c === 'games' && b.opponentId !== undefined && (typeof b.opponentId !== 'string' || !ID.test(b.opponentId))) return 'bad opponentId';
  if (c === 'games') { const e = validatePlays(b); if (e) return e; }
  if (c === 'games' && b.awards !== undefined && (typeof b.awards !== 'object' || b.awards === null || Object.keys(b.awards).some((k) => !['macho', 'wrench'].includes(k)) || Object.values(b.awards).some((v) => v !== undefined && (typeof v !== 'string' || !ID.test(v))))) return 'awards must be macho/wrench player ids';
  if (c === 'games' && b.playoff !== undefined && typeof b.playoff !== 'boolean') return 'playoff must be true/false';
  if (c === 'games' && b.recapAudio !== undefined && (typeof b.recapAudio !== 'string' || !/^\/(audio\/[A-Za-z0-9_-]+|photos\/audio-[A-Za-z0-9_-]+)\.(m4a|mp3|wav)$/.test(b.recapAudio))) return 'recapAudio must be a site audio file';
  if (c === 'content' && (typeof b.title !== 'string' || b.title.length > 160 || typeof b.body !== 'string' || !b.body.trim() || b.body.length > 8000)) return 'page text needs a title (≤160 chars) and body (≤8000 chars)';
  if (c === 'seasons') {
    if (typeof b.name !== 'string' || !b.name.trim() || b.name.trim().length > 60) return 'season needs a name (≤60 chars)';
    if (typeof b.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.start)) return 'season start must be a date (YYYY-MM-DD)';
  }
  if (c === 'teams') {
    if (typeof b.name !== 'string' || !b.name.trim() || b.name.length > 60) return 'team needs a name (≤60 chars)';
    if (b.logoUrl !== undefined && (typeof b.logoUrl !== 'string' || !/^\/photos\/[A-Za-z0-9_.-]+\.jpg$/.test(b.logoUrl))) return 'logoUrl must be an uploaded photo';
  }
  if (c === 'honors') {
    if (typeof b.title !== 'string' || !b.title.trim() || b.title.length > 120) return 'section needs a title (≤120 chars)';
    if (!['banners', 'clubs', 'featured', 'moments', 'list'].includes(b.style)) return 'style must be banners, clubs, featured, moments or list';
    if (!Array.isArray(b.entries) || b.entries.length > 500) return 'entries must be a list (≤500)';
    if (b.entries.some((e: any) => !e || typeof e.year !== 'string' || e.year.length > 12 || typeof e.text !== 'string' || e.text.length > 2000)) return 'each entry needs a year (≤12 chars) and text (≤2000 chars)';
    if (b.note !== undefined && (typeof b.note !== 'string' || b.note.length > 1000)) return 'note must be ≤1000 chars';
    if (typeof b.order !== 'number') return 'order must be a number';
  }
  if (c === 'history') {
    if (typeof b.title !== 'string' || !b.title.trim() || b.title.length > 160) return 'season needs a title (≤160 chars)';
    for (const k of ['subtitle', 'caption'] as const) if (b[k] !== undefined && (typeof b[k] !== 'string' || b[k].length > 2000)) return `${k} must be text ≤2000 chars`;
    if (b.photoUrl !== undefined && (typeof b.photoUrl !== 'string' || !/^\/(history|photos)\/[A-Za-z0-9_.-]+\.jpg$/.test(b.photoUrl))) return 'photoUrl must be a site photo';
    if (!Array.isArray(b.games) || b.games.length > 200) return 'games must be a list (≤200)';
    if (b.games.some((g: any) => !g || ['date', 'time', 'opponent', 'result'].some((k) => typeof g[k] !== 'string' || g[k].length > 120))) return 'each game needs date, time, opponent and result text';
    if (typeof b.order !== 'number') return 'order must be a number';
  }
  if (c === 'seasonstats' && !cleanStat(b)) return 'season stat needs season, playerId and gp';
  if (c === 'posts' && (typeof b.title !== 'string' || !b.title || typeof b.body !== 'string')) return 'post needs title and body';
  return null;
}

const MAX_PLAYS = 200, PENALTY_MINUTES = [2, 4, 5, 10];
const optId = (v: unknown) => v === undefined || (typeof v === 'string' && ID.test(v));
const optCount = (v: unknown) => v === undefined || (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1000);
/** A game's play-by-play, dressed list and goalie numbers (shared/types.ts Play, GoalieLine). */
function validatePlays(b: any): string | null {
  if (b.plays !== undefined) {
    if (!Array.isArray(b.plays) || b.plays.length > MAX_PLAYS) return `plays must be a list (≤${MAX_PLAYS})`;
    for (const p of b.plays) {
      if (!p || typeof p.id !== 'string' || !ID.test(p.id)) return 'each play needs an id';
      if (p.period !== undefined && !['1', '2', '3', 'OT'].includes(p.period)) return 'period must be 1, 2, 3 or OT';
      if (['gwg', 'gtg', 'ppg', 'shg', 'ps'].some((k) => p[k] !== undefined && typeof p[k] !== 'boolean')) return 'goal types must be true/false';
      if (p.type === 'goal') {
        if (typeof p.scorer !== 'string' || !ID.test(p.scorer) || !optId(p.a1) || !optId(p.a2)) return 'a goal needs a scorer (assists optional)';
        if (p.ps && (p.a1 || p.a2)) return 'a penalty-shot goal has no assists';
      } else if (p.type === 'oppgoal') {
        // a goal against: the period is all it carries
      } else if (p.type === 'psmiss') {
        if (typeof p.shooter !== 'string' || !ID.test(p.shooter)) return 'a penalty shot needs a shooter';
      } else if (p.type === 'penalty') {
        if (typeof p.player !== 'string' || !ID.test(p.player) || !optId(p.servedBy)) return 'a penalty needs a player';
        if (typeof p.infraction !== 'string' || !p.infraction.trim() || p.infraction.length > 40) return 'a penalty needs an infraction (≤40 chars)';
        if (!PENALTY_MINUTES.includes(p.minutes)) return 'penalty minutes must be 2, 4, 5 or 10';
      } else return 'play type must be goal, penalty, psmiss or oppgoal';
    }
  }
  if (b.played !== undefined && (!Array.isArray(b.played) || b.played.length > 100 || !b.played.every((x: unknown) => typeof x === 'string' && ID.test(x)))) return 'played must be a list of player ids';
  const optBool = (v: unknown) => v === undefined || typeof v === 'boolean';
  if (b.goalies !== undefined && (!Array.isArray(b.goalies) || b.goalies.length > 4 || !b.goalies.every((g: any) => g && typeof g.playerId === 'string' && ID.test(g.playerId) && optCount(g.sa) && optCount(g.ga) && optCount(g.soSA) && optCount(g.soGA) && optBool(g.decision) && optBool(g.shutout)))) return 'goalies must be player ids with whole-number SA/GA';
  if (b.skaters !== undefined && (!Array.isArray(b.skaters) || b.skaters.length > 100 || !b.skaters.every((x: any) => x && typeof x.playerId === 'string' && ID.test(x.playerId) && optCount(x.sog) && optCount(x.soAtt) && optCount(x.soG)))) return 'skaters must be player ids with whole-number SOG and shootout numbers';
  return null;
}

const SEASON = /^[A-Za-z0-9 _-]{1,20}$/;
const count = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100000 ? (v as number) : NaN);
/** A well-formed SeasonStat (non-negative whole numbers only), or null. */
function cleanStat(b: any): SeasonStat | null {
  if (!b || typeof b.season !== 'string' || !SEASON.test(b.season) || typeof b.playerId !== 'string' || !ID.test(b.playerId)) return null;
  const out: SeasonStat = { id: statId(b.season, b.playerId), season: b.season, playerId: b.playerId, gp: 0 };
  for (const k of ['gp', 'g', 'a', 'pim', 'sog', 'sa', 'ga'] as const) {
    const n = count(b[k]);
    if (Number.isNaN(n)) return null;
    if (n !== undefined) out[k] = n;
  }
  return out.gp !== undefined && b.gp !== undefined ? out : null;
}
export const statId = (season: string, playerId: string) => `${season.replace(/[^A-Za-z0-9_-]/g, '_')}__${playerId}`;

const MAX_IMPORT_PLAYERS = 2000, MAX_IMPORT_STATS = 5000;
/**
 * ADMINS ONLY. POST /api/import {players, seasonStats}: creates new (usually retired) players, then upserts season totals.
 * POST /api/import/delete-season {season}: removes every imported total for that season (players stay).
 * Everything is validated before anything is written, so a bad file writes nothing.
 */
async function importData(sub: string | undefined, body: any, ctx: Ctx): Promise<Res> {
  const store = ctx.store;
  if (sub === 'delete-season') {
    const season = typeof body?.season === 'string' ? body.season : '';
    const mine = (await store.list('seasonstats')).filter((s) => s.season === season);
    for (const s of mine) await store.remove('seasonstats', s.id);
    return { status: 200, body: { ok: true, removed: mine.length } };
  }
  if (sub) return { status: 404, body: { error: 'not found' } };
  const players: unknown[] = Array.isArray(body?.players) ? body.players : [];
  const stats: unknown[] = Array.isArray(body?.seasonStats) ? body.seasonStats : [];
  if (players.length > MAX_IMPORT_PLAYERS || stats.length > MAX_IMPORT_STATS) return { status: 400, body: { error: `at most ${MAX_IMPORT_PLAYERS} players and ${MAX_IMPORT_STATS} season rows per import` } };
  const existing = new Set((await store.list('players')).map((p) => p.id));
  const newPlayers: Player[] = [];
  for (const [i, p] of players.entries()) {
    const b = p as any;
    const err = validate('players', b);
    if (err || typeof b.id !== 'string' || !ID.test(b.id)) return { status: 400, body: { error: `player ${i + 1}: ${err ?? 'bad id'}` } };
    if (existing.has(b.id)) return { status: 409, body: { error: `player ${b.name} already exists — reload and try again` } };
    if (!Number.isInteger(b.number) || b.number < 0 || b.number > 999) return { status: 400, body: { error: `player ${b.name}: jersey number must be 0-999` } };
    const keep = ['id', 'number', 'name', 'position', 'grade', 'shoots', 'retired', 'retiredYear', 'hometown', 'height', 'weight', 'bio', 'hof', 'hofYear', 'hofCitation'] as const;
    const clean: any = {};
    for (const k of keep) if (b[k] !== undefined && b[k] !== '') clean[k] = typeof b[k] === 'string' ? b[k].slice(0, k === 'bio' ? 4000 : k === 'hofCitation' ? 300 : 80) : b[k];
    if (clean.shoots !== undefined && clean.shoots !== 'L' && clean.shoots !== 'R') delete clean.shoots;
    if (clean.retired !== undefined) clean.retired = clean.retired === true || undefined;
    if (clean.hof !== undefined) clean.hof = clean.hof === true || undefined;
    newPlayers.push(clean);
    existing.add(b.id);
  }
  const rows: SeasonStat[] = [];
  for (const [i, s] of stats.entries()) {
    const row = cleanStat(s);
    if (!row) return { status: 400, body: { error: `season row ${i + 1}: needs season, playerId and whole-number stats` } };
    if (!existing.has(row.playerId)) return { status: 400, body: { error: `season row ${i + 1}: unknown player` } };
    rows.push(row);
  }
  await store.putMany('players', newPlayers as unknown as { id: string }[]);
  await store.putMany('seasonstats', rows as unknown as { id: string }[]);
  return { status: 200, body: { ok: true, players: newPlayers.length, seasonStats: rows.length } };
}

/**
 * Routes: GET /api/{collection}; PUT /api/{collection}/{id} (upsert); DELETE /api/{collection}/{id}.
 * Write authorization is enforced by API Gateway's JWT authorizer (or LOCAL dev mode); the router trusts the caller.
 */
/** MEMBERS ONLY: POST /api/games/{id}/checkin {playerId, status:'in'|'out'} — availability for a roster player. */
async function checkin(gameId: string, body: any, ctx: Ctx): Promise<Res> {
  const store = ctx.store;
  const playerId = typeof body?.playerId === 'string' ? body.playerId : '';
  if (!ID.test(playerId)) return { status: 400, body: { error: 'playerId required' } };
  if (body.status !== 'in' && body.status !== 'out') return { status: 400, body: { error: "status must be 'in' or 'out'" } };
  const id = `${gameId}__${playerId}`;
  if (!ID.test(id)) return { status: 400, body: { error: 'bad id' } };
  const player = (await store.list('players')).find((p) => p.id === playerId);
  if (!player || player.retired) return { status: 404, body: { error: 'player is not on the active roster' } };
  // Admins may mark any roster player. A player account may only mark the player it is linked to.
  if (ctx.caller !== 'admin') {
    const mine = await linkFor(store, ctx.email);
    if (!mine) return { status: 403, body: { error: "your account isn't linked to a player yet — ask a coach to link it" } };
    if (mine !== playerId) return { status: 403, body: { error: 'you can only check in your own player' } };
  }
  const game = (await store.list('games')).find((g) => g.id === gameId);
  if (!game) return { status: 404, body: { error: 'game not found' } };
  if (game.status !== 'scheduled') return { status: 409, body: { error: 'check-in is only open for upcoming games' } };
  await store.put('checkins', { id, gameId, playerId, status: body.status, at: new Date().toISOString() });
  return { status: 200, body: { ok: true } };
}

const MAX_PHOTO_BYTES = 1_000_000;

const AUDIO_TYPES: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'm4a', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav' };
const MAX_AUDIO_BYTES = 25_000_000;
/** Where an uploaded recap voiceover goes in the photo bucket (served at /photos/<key>), or why it's refused. */
export function audioUploadKey(gameId: string, type: string, size: number, now = Date.now()): { key: string; type: string } | string {
  if (!ID.test(gameId)) return 'bad game id';
  const ext = AUDIO_TYPES[type];
  if (!ext) return 'audio must be MP3, M4A or WAV';
  if (!Number.isInteger(size) || size < 1 || size > MAX_AUDIO_BYTES) return 'audio must be under 25 MB';
  return { key: `audio-${gameId}-${now.toString(36)}.${ext}`, type };
}

/** POST /api/audio/{gameId} {type, size} -> {uploadUrl, url}: a short-lived link to PUT the file straight to storage. */
async function audioUpload(gameId: string, body: any, photos: PhotoStore): Promise<Res> {
  const k = audioUploadKey(gameId, String(body?.type ?? ''), Number(body?.size));
  if (typeof k === 'string') return { status: 400, body: { error: k } };
  return { status: 200, body: { uploadUrl: await photos.uploadUrl(k.key, k.type, Number(body.size)), url: `/photos/${k.key}` } };
}

/** PUT /api/photos/{playerId or teamId} {image: base64 JPEG} -> {url}. Admin only (API Gateway authorizer). */
async function uploadPhoto(id: string, body: any, photos: PhotoStore): Promise<Res> {
  if (!ID.test(id)) return { status: 400, body: { error: 'bad id' } };
  const b64 = typeof body?.image === 'string' ? body.image : '';
  const bytes = Buffer.from(b64, 'base64');
  if (bytes.length < 100 || bytes.length > MAX_PHOTO_BYTES) return { status: 400, body: { error: 'image must be under 1 MB' } };
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { status: 400, body: { error: 'image must be a JPEG' } };
  const key = `${id}-${Date.now().toString(36)}.jpg`;
  await photos.put(key, bytes);
  return { status: 200, body: { url: `/photos/${key}` } };
}

/**
 * PUT /api/me/profile {bio?, photoUrl?}: a signed-in member edits their own linked player's bio and photo, nothing else.
 * photoUrl must be one of their own uploads (/photos/<their id>-….jpg) or '' to remove it.
 */
async function updateOwnProfile(body: any, ctx: Ctx): Promise<Res> {
  const playerId = await linkFor(ctx.store, ctx.email);
  if (!playerId) return { status: 403, body: { error: 'your account isn’t linked to a player yet — ask an admin' } };
  const p = (await ctx.store.list('players')).find((x) => x.id === playerId) as Player | undefined;
  if (!p) return { status: 404, body: { error: 'player not found' } };
  const next: Player = { ...p };
  if (body?.bio !== undefined) {
    if (typeof body.bio !== 'string' || body.bio.length > 2000) return { status: 400, body: { error: 'bio must be 2000 characters or less' } };
    next.bio = body.bio.trim() || undefined;
  }
  if (body?.photoUrl !== undefined) {
    if (body.photoUrl === '') next.photoUrl = undefined;
    else if (typeof body.photoUrl === 'string' && new RegExp(`^/photos/${playerId}-[a-z0-9]+\\.jpg$`).test(body.photoUrl)) next.photoUrl = body.photoUrl;
    else return { status: 400, body: { error: 'photo must be one you uploaded' } };
  }
  await ctx.store.put('players', next as unknown as { id: string });
  return { status: 200, body: next };
}

const deny = (ctx: Ctx, need: 'member' | 'admin'): Res | null => {
  if (ctx.caller === 'admin') return null;
  if (need === 'member' && ctx.caller === 'player') return null;
  return ctx.caller === 'guest'
    ? { status: need === 'admin' ? 403 : 401, body: { error: need === 'admin' ? 'admins only' : 'members only — sign in' } }
    : { status: 403, body: { error: 'admins only' } };
};

// ---------------------------------------------------------------- gallery (anyone reads, admins write)
const MAX_FULL = 1_500_000, MAX_THUMB = 250_000, MAX_ALBUMS = 100, MAX_PER_ALBUM = 300, MAX_TAGS = 40;
const keysOf = (m: { albumId: string; id: string }) => ({ full: `${m.albumId}-${m.id}.jpg`, thumb: `${m.albumId}-${m.id}-t.jpg` });
const jpeg = (b64: unknown, max: number) => {
  const bytes = Buffer.from(typeof b64 === 'string' ? b64 : '', 'base64');
  return bytes.length >= 100 && bytes.length <= max && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null;
};
const byAt = (a: Media, b: Media) => a.at.localeCompare(b.at);

async function view(m: Media, g: GalleryStore): Promise<MediaView> {
  const k = keysOf(m);
  const [thumbUrl, url] = await Promise.all([g.url(k.thumb), g.url(k.full)]);
  return { ...m, thumbUrl, url };
}

async function gallery(method: string, parts: string[], body: any, ctx: Ctx): Promise<Res> {
  const { store, gallery: g } = ctx;
  const [, , , kind, id, sub] = parts;
  const albums = async () => (await store.list('albums')) as unknown as Album[];
  const media = async () => (await store.list('media')) as unknown as Media[];

  if (kind === 'albums' && !id && method === 'GET') {
    const [as, ms] = await Promise.all([albums(), media()]);
    const out: AlbumSummary[] = await Promise.all(as.sort((a, b) => b.date.localeCompare(a.date)).map(async (a) => {
      const mine = ms.filter((m) => m.albumId === a.id).sort(byAt);
      const cover = mine.find((m) => m.id === a.coverId) ?? mine[0];
      return { ...a, count: mine.length, coverUrl: cover ? await g.url(keysOf(cover).thumb) : undefined };
    }));
    return { status: 200, body: out };
  }
  if (kind === 'albums' && id && !sub && method === 'GET') {
    const a = (await albums()).find((x) => x.id === id);
    if (!a) return { status: 404, body: { error: 'album not found' } };
    const mine = (await media()).filter((m) => m.albumId === id).sort(byAt);
    const detail: AlbumDetail = { album: a, media: await Promise.all(mine.map((m) => view(m, g))) };
    return { status: 200, body: detail };
  }
  // GET /api/gallery/tagged/{playerId}: every photo that player is tagged in, newest album first.
  if (kind === 'tagged' && id && method === 'GET') {
    if (!ID.test(id)) return { status: 400, body: { error: 'bad id' } };
    const [as, ms] = await Promise.all([albums(), media()]);
    const title = new Map(as.map((a) => [a.id, a]));
    const mine = ms.filter((m) => m.tags?.includes(id) && title.has(m.albumId))
      .sort((a, b) => title.get(b.albumId)!.date.localeCompare(title.get(a.albumId)!.date) || byAt(a, b));
    const out: TaggedPhoto[] = await Promise.all(mine.map(async (m) => ({ ...(await view(m, g)), albumTitle: title.get(m.albumId)!.title })));
    return { status: 200, body: out };
  }

  const w = deny(ctx, 'admin');
  if (w) return w;
  if (!id || !ID.test(id)) return { status: 400, body: { error: 'bad id' } };

  if (kind === 'albums' && !sub && method === 'PUT') {
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 80 || typeof body?.date !== 'string') return { status: 400, body: { error: 'album needs a title (≤80 chars) and date' } };
    const existing = await albums();
    if (!existing.some((a) => a.id === id) && existing.length >= MAX_ALBUMS) return { status: 400, body: { error: 'too many albums' } };
    const album: Album = { id, title, date: body.date, description: typeof body.description === 'string' ? body.description.slice(0, 500) : undefined, coverId: typeof body.coverId === 'string' && ID.test(body.coverId) ? body.coverId : undefined };
    await store.put('albums', album as unknown as { id: string });
    return { status: 200, body: album };
  }
  if (kind === 'albums' && !sub && method === 'DELETE') {
    const mine = (await media()).filter((m) => m.albumId === id);
    await g.remove(mine.flatMap((m) => Object.values(keysOf(m))));
    for (const m of mine) await store.remove('media', m.id);
    await store.remove('albums', id);
    return { status: 200, body: { ok: true } };
  }
  if (kind === 'albums' && sub === 'photos' && method === 'POST') {
    if (!(await albums()).some((a) => a.id === id)) return { status: 404, body: { error: 'album not found' } };
    if ((await media()).filter((m) => m.albumId === id).length >= MAX_PER_ALBUM) return { status: 400, body: { error: 'album is full' } };
    const full = jpeg(body?.image, MAX_FULL), thumb = jpeg(body?.thumb, MAX_THUMB);
    if (!full || !thumb) return { status: 400, body: { error: 'image and thumb must be JPEGs (≤1.5 MB / ≤250 KB)' } };
    const m: Media = { id: randomUUID().replace(/-/g, '').slice(0, 12), albumId: id, at: new Date().toISOString(), caption: typeof body.caption === 'string' && body.caption.trim() ? body.caption.trim().slice(0, 200) : undefined };
    const k = keysOf(m);
    await Promise.all([g.put(k.full, full), g.put(k.thumb, thumb)]);
    await store.put('media', m as unknown as { id: string });
    return { status: 200, body: await view(m, g) };
  }
  if (kind === 'media' && (method === 'PUT' || method === 'DELETE')) {
    const m = (await media()).find((x) => x.id === id);
    if (!m) return { status: 404, body: { error: 'photo not found' } };
    if (method === 'PUT') {
      // Only the fields sent change: tagging a photo keeps its caption and vice versa.
      const next: Media = { ...m };
      if (body?.caption !== undefined) next.caption = typeof body.caption === 'string' && body.caption.trim() ? body.caption.trim().slice(0, 200) : undefined;
      if (body?.tags !== undefined) {
        if (!Array.isArray(body.tags) || body.tags.length > MAX_TAGS || body.tags.some((t: unknown) => typeof t !== 'string' || !ID.test(t))) return { status: 400, body: { error: `tags must be up to ${MAX_TAGS} player ids` } };
        const known = new Set((await store.list('players')).map((p) => p.id));
        const tags = [...new Set(body.tags as string[])].filter((t) => known.has(t));
        next.tags = tags.length ? tags : undefined;
      }
      await store.put('media', next as unknown as { id: string });
      return { status: 200, body: { ok: true } };
    }
    await g.remove(Object.values(keysOf(m)));
    await store.remove('media', id);
    const a = (await albums()).find((x) => x.id === m.albumId);
    if (a?.coverId === id) await store.put('albums', { ...a, coverId: undefined } as unknown as { id: string });
    return { status: 200, body: { ok: true } };
  }
  return { status: 404, body: { error: 'not found' } };
}

// ---------------------------------------------------------------- members (admins only)
const EMAIL = /^[^\s@<>]{1,64}@[^\s@<>]{1,255}\.[^\s@<>]{2,}$/;

async function activePlayer(store: Store, id: unknown): Promise<boolean> {
  return typeof id === 'string' && (await store.list('players')).some((p) => p.id === id && !p.retired);
}

async function members(method: string, parts: string[], body: any, ctx: Ctx): Promise<Res> {
  const d = deny(ctx, 'admin');
  if (d) return d;
  const sub = parts[3];
  if (method === 'GET' && !sub) {
    const links = await allLinks(ctx.store);
    const list: Member[] = (await ctx.members.list()).map((m) => ({ ...m, playerId: links.find((l) => l.id === linkId(m.email))?.playerId }));
    return { status: 200, body: list };
  }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email)) return { status: 400, body: { error: 'valid email required' } };
  if (method === 'POST' && !sub) {
    if (body.role !== 'admin' && body.role !== 'player') return { status: 400, body: { error: "role must be 'admin' or 'player'" } };
    const hasLink = body.playerId !== undefined && body.playerId !== null && body.playerId !== '';
    if (body.role === 'player' && !hasLink) return { status: 400, body: { error: 'a player account must be linked to a roster player' } };
    if (hasLink && !(await activePlayer(ctx.store, body.playerId))) return { status: 400, body: { error: 'that player is not on the active roster' } };
    try { await ctx.members.invite(email, body.role); } catch (e) {
      if (e instanceof MemberExistsError) return { status: 409, body: { error: 'that email already has an account' } };
      throw e;
    }
    if (hasLink) await ctx.store.put('links', { id: linkId(email), email, playerId: body.playerId });
    return { status: 200, body: { ok: true } };
  }
  if (method === 'PUT' && sub === 'link') {
    const target = (await ctx.members.list()).find((m) => m.email.toLowerCase() === email);
    if (!target) return { status: 404, body: { error: 'no such member' } };
    if (body.playerId === null || body.playerId === '') {
      if (target.role === 'player') return { status: 400, body: { error: 'a player account must stay linked to a roster player' } };
      await ctx.store.remove('links', linkId(email));
    } else {
      if (!(await activePlayer(ctx.store, body.playerId))) return { status: 400, body: { error: 'that player is not on the active roster' } };
      await ctx.store.put('links', { id: linkId(email), email, playerId: body.playerId });
    }
    return { status: 200, body: { ok: true } };
  }
  if (method === 'POST' && sub === 'remove') {
    if (email === ctx.email?.toLowerCase()) return { status: 400, body: { error: "you can't remove your own account" } };
    const all: Member[] = await ctx.members.list();
    const target = all.find((m) => m.email.toLowerCase() === email);
    if (target?.role === 'admin' && all.filter((m) => m.role === 'admin').length <= 1) return { status: 400, body: { error: "can't remove the last admin" } };
    await ctx.members.remove(email);
    await ctx.store.remove('links', linkId(email));
    return { status: 200, body: { ok: true } };
  }
  return { status: 404, body: { error: 'not found' } };
}

export async function route(method: string, rawPath: string, body: unknown, ctx: Ctx): Promise<Res> {
  const parts = rawPath.split('/');
  const [, api, coll, id] = parts;
  if (api === 'api' && coll === 'gallery') return gallery(method, parts, body, ctx);
  if (api === 'api' && coll === 'members') return members(method, parts, body, ctx);
  if (api === 'api' && coll === 'me' && method === 'GET') {
    const d = deny(ctx, 'member');
    if (d) return d;
    const me: Me = { role: ctx.caller, email: ctx.email, playerId: await linkFor(ctx.store, ctx.email) };
    return { status: 200, body: me };
  }
  if (api === 'api' && coll === 'import' && method === 'POST') return deny(ctx, 'admin') ?? importData(id, body, ctx);
  if (api === 'api' && coll === 'photos' && method === 'PUT') {
    // admins upload any photo; a signed-in player only their own (their account's linked roster player)
    if (ctx.caller === 'admin') return uploadPhoto(id, body, ctx.photos);
    if (ctx.caller === 'player' && id && id === (await linkFor(ctx.store, ctx.email))) return uploadPhoto(id, body, ctx.photos);
    return { status: 403, body: { error: 'you can only change your own photo' } };
  }
  if (api === 'api' && coll === 'digest' && id === 'send' && method === 'POST') {
    // ADMINS: send today's game-day email to the captain and alternates now (instead of waiting for 9 AM)
    const d = deny(ctx, 'admin'); if (d) return d;
    if (!ctx.mailer) return { status: 500, body: { error: 'email is not set up' } };
    const r = await sendGameDayDigest({ store: ctx.store, mailer: ctx.mailer, now: new Date(), site: process.env.SITE_URL ?? 'https://deknightshockey.com', force: true });
    // report names, not addresses
    return { status: 200, body: { subject: r.subject, sent: r.sent.length, failed: r.failed.length, unlinked: r.unlinked, skipped: r.skipped } };
  }
  if (api === 'api' && coll === 'me' && id === 'profile' && method === 'PUT') return deny(ctx, 'member') ?? updateOwnProfile(body, ctx);
  if (api === 'api' && coll === 'calendar.ics' && method === 'GET') {
    // public subscribable schedule (Schedule page → "Subscribe"): calendar apps re-fetch it every few hours
    const [games, teams] = await Promise.all([ctx.store.list('games'), ctx.store.list('teams')]);
    const gs = (games as unknown as Game[]).sort((a, b) => a.date.localeCompare(b.date));
    return { status: 200, type: 'text/calendar; charset=utf-8', body: calendarFeed(gs, (g) => opponentOf(g, teams as unknown as Team[]).name) };
  }
  if (api === 'api' && coll === 'audio' && method === 'POST') return deny(ctx, 'admin') ?? audioUpload(id, body, ctx.photos);
  if (api !== 'api' || !COLLECTIONS.includes(coll as Collection)) return { status: 404, body: { error: 'not found' } };
  const c = coll as Collection;
  const store = ctx.store;
  if (method === 'POST' && c === 'games' && parts[4] === 'checkin' && parts.length === 5) return deny(ctx, 'member') ?? checkin(id, body, ctx); // members only; players only for their own linked player
  if (method === 'GET' && !id) {
    if (c === 'checkins') { const d = deny(ctx, 'member'); if (d) return d; } // availability is internal: members only
    return { status: 200, body: await store.list(c) }; // everything else here is public
  }
  // Everything below is a write: admins only (API Gateway only proves "has a valid token"; players have tokens too).
  const forbidden = deny(ctx, 'admin');
  if (forbidden) return forbidden;
  if (c === 'checkins' && method === 'PUT') return { status: 405, body: { error: 'use POST /api/games/{id}/checkin' } };
  if (!id || !ID.test(id)) return { status: 400, body: { error: 'bad id' } };
  if (method === 'PUT') {
    const err = validate(c, body);
    if (err) return { status: 400, body: { error: err } };
    if (c === 'seasonstats') {
      const row = cleanStat(body)!;
      if (row.id !== id) return { status: 400, body: { error: 'id must be season__playerId' } };
      await store.put(c, row as unknown as { id: string });
    } else await store.put(c, { ...(body as object), id });
    return { status: 200, body: { ok: true } };
  }
  if (method === 'DELETE') { await store.remove(c, id); return { status: 200, body: { ok: true } }; }
  return { status: 405, body: { error: 'method not allowed' } };
}
