import type { Checkin, Collection, Game, PageText, Season, Team, HistorySeason, HonorSection, ImportBatch, Player, Post, SeasonStat } from '../../shared/types';
import { config } from './config';
import { authHeader, signOut } from './auth';
import type { AlbumDetail, AlbumSummary, Album, MediaView, Me, Member, TaggedPhoto } from '../../shared/types';

async function req(path: string, init?: RequestInit) {
  const r = await fetch(config.apiUrl + path, { ...init, headers: { 'content-type': 'application/json', ...authHeader(), ...init?.headers } });
  if (!r.ok) {
    if (r.status === 401 && authHeader().Authorization) signOut(); // expired token: drop to guest
    throw new Error(r.status === 401 ? 'Please sign in again' : ((await r.json().catch(() => ({}))).error ?? r.statusText));
  }
  return r.json();
}
export const list = <T,>(c: Collection): Promise<T[]> => req('/' + c);
export const save = <T extends { id: string }>(c: Collection, item: T) => req(`/${c}/${item.id}`, { method: 'PUT', body: JSON.stringify(item) });
export const remove = (c: Collection, id: string) => req(`/${c}/${id}`, { method: 'DELETE' });

export interface Data { players: Player[]; teams: Team[]; seasons: Season[]; content: PageText[]; games: Game[]; posts: Post[]; checkins: Checkin[]; seasonStats: SeasonStat[]; honors: HonorSection[]; history: HistorySeason[]; me: Me | null }
export const checkin = (gameId: string, playerId: string, status: 'in' | 'out') =>
  req(`/games/${gameId}/checkin`, { method: 'POST', body: JSON.stringify({ playerId, status }) });
/** Check-ins are members-only, so guests never request them. */
export async function loadAll(isMember: boolean): Promise<Data> {
  const [players, teams, seasons, content, games, posts, seasonStats, honors, history, checkins, me] = await Promise.all([list<Player>('players'), list<Team>('teams').catch(() => [] as Team[]), list<Season>('seasons').catch(() => [] as Season[]), list<PageText>('content').catch(() => [] as PageText[]), list<Game>('games'), list<Post>('posts'),
    list<SeasonStat>('seasonstats').catch(() => [] as SeasonStat[]), // tolerate an older API that predates imports
    list<HonorSection>('honors').catch(() => [] as HonorSection[]),
    list<HistorySeason>('history').catch(() => [] as HistorySeason[]),
    isMember ? list<Checkin>('checkins') : Promise.resolve([]), isMember ? (req('/me') as Promise<Me>) : Promise.resolve(null)]);
  games.sort((a, b) => a.date.localeCompare(b.date));
  posts.sort((a, b) => b.date.localeCompare(a.date));
  players.sort((a, b) => a.number - b.number);
  honors.sort((a, b) => a.order - b.order);
  history.sort((a, b) => a.order - b.order);
  teams.sort((a, b) => a.name.localeCompare(b.name));
  seasons.sort((a, b) => a.start.localeCompare(b.start));
  return { players, teams, seasons, content, games, posts, checkins, seasonStats, honors, history, me };
}
// --- legacy import (admins)
export const importBatch = (b: ImportBatch): Promise<{ players: number; seasonStats: number }> => req('/import', { method: 'POST', body: JSON.stringify(b) });
export const deleteSeason = (season: string): Promise<{ removed: number }> => req('/import/delete-season', { method: 'POST', body: JSON.stringify({ season }) });
export async function uploadPhoto(playerId: string, /* or a team id */ base64Jpeg: string): Promise<string> {
  return (await req(`/photos/${playerId}`, { method: 'PUT', body: JSON.stringify({ image: base64Jpeg }) })).url;
}
const AUDIO_EXT: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' };
/** Upload a recap voiceover: ask the API for a signed link, PUT the file straight to storage, return its site URL. */
export async function uploadAudio(gameId: string, file: File): Promise<string> {
  const type = file.type || AUDIO_EXT[file.name.split('.').pop()?.toLowerCase() ?? ''] || '';
  const { uploadUrl, url } = await req(`/audio/${gameId}`, { method: 'POST', body: JSON.stringify({ type, size: file.size }) });
  const r = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': type }, body: file });
  if (!r.ok) throw new Error(`upload failed (${r.status})`);
  return url;
}
/** A signed-in player updates their own photo and bio (the server only lets them touch those two). */
export const updateMyProfile = (patch: { bio?: string; photoUrl?: string }): Promise<Player> => req('/me/profile', { method: 'PUT', body: JSON.stringify(patch) });
/** ADMINS: send today's game-day email to the captain and alternates now. */
export const sendCaptainDigest = (): Promise<{ subject?: string; sent: number; failed: number; unlinked: string[]; skipped?: string }> => req('/digest/send', { method: 'POST' });
export const newId = (prefix = '') => prefix + Math.random().toString(36).slice(2, 10);

// --- gallery (anyone can view; writes are admin-only)
export const listAlbums = (): Promise<AlbumSummary[]> => req('/gallery/albums');
export const getAlbum = (id: string): Promise<AlbumDetail> => req(`/gallery/albums/${id}`);
export const saveAlbum = (a: Album): Promise<Album> => req(`/gallery/albums/${a.id}`, { method: 'PUT', body: JSON.stringify(a) });
export const deleteAlbum = (id: string) => req(`/gallery/albums/${id}`, { method: 'DELETE' });
export const uploadMedia = (albumId: string, image: string, thumb: string, caption?: string): Promise<MediaView> =>
  req(`/gallery/albums/${albumId}/photos`, { method: 'POST', body: JSON.stringify({ image, thumb, caption }) });
export const deleteMedia = (id: string) => req(`/gallery/media/${id}`, { method: 'DELETE' });
export const saveCaption = (id: string, caption: string) => req(`/gallery/media/${id}`, { method: 'PUT', body: JSON.stringify({ caption }) });
export const saveTags = (id: string, tags: string[]) => req(`/gallery/media/${id}`, { method: 'PUT', body: JSON.stringify({ tags }) });
export const taggedPhotos = (playerId: string): Promise<TaggedPhoto[]> => req(`/gallery/tagged/${playerId}`);

// --- member accounts (admins)
export const listMembers = (): Promise<Member[]> => req('/members');
export const inviteMember = (email: string, role: Member['role'], playerId?: string) => req('/members', { method: 'POST', body: JSON.stringify({ email, role, playerId: playerId || undefined }) });
export const setMemberPlayer = (email: string, playerId: string | null) => req('/members/link', { method: 'PUT', body: JSON.stringify({ email, playerId }) });
export const removeMember = (email: string) => req('/members/remove', { method: 'POST', body: JSON.stringify({ email }) });
