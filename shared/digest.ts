// The game-day email for the captain and alternates: today's games and who's in, out, or hasn't answered.
import type { Checkin, Game, Player, Team } from './types';
import { opponentOf } from './teams';

const TZ = 'America/New_York';
const POS: Player['position'][] = ['F', 'D', 'G'];

/** The local date (YYYY-MM-DD) in New York for an instant. */
export const nyDate = (at: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
/** The local hour (0-23) in New York for an instant. */
export const nyHour = (at: Date) => Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(at));

const time12 = (iso: string) => { const [h, m] = iso.slice(11, 16).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** "F #12 Jeff Bell, #81 Ryan Harrison · D #18 Rob Riedel" (by position, then number). */
function byPosition(ps: Player[]): string {
  return POS.map((pos) => {
    const g = ps.filter((p) => p.position === pos).sort((a, b) => a.number - b.number);
    return g.length ? `${pos} ${g.map((p) => `#${p.number} ${p.name}`).join(', ')}` : '';
  }).filter(Boolean).join(' · ') || '—';
}

export interface Digest { subject: string; text: string; html: string }

/** The email for `day` (YYYY-MM-DD), or null when there's no (non-cancelled) game that day. */
export function gameDayDigest(day: string, games: Game[], players: Player[], checkins: Checkin[], teams: Team[], site: string): Digest | null {
  const today = games.filter((g) => g.date.slice(0, 10) === day && g.status !== 'cancelled').sort((a, b) => a.date.localeCompare(b.date));
  if (!today.length) return null;
  const roster = players.filter((p) => !p.retired);
  const blocks = today.map((g) => {
    const opp = opponentOf(g, teams).name;
    const status = new Map(checkins.filter((c) => c.gameId === g.id).map((c) => [c.playerId, c.status]));
    const ins = roster.filter((p) => status.get(p.id) === 'in'), outs = roster.filter((p) => status.get(p.id) === 'out');
    const none = roster.filter((p) => !status.has(p.id));
    const title = `Knights vs ${opp}, ${time12(g.date)}${g.playoff ? ' (Playoffs)' : ''}`;
    const rows: [string, Player[]][] = [['IN', ins], ['OUT', outs], ['NO RESPONSE', none]];
    return {
      title,
      text: [title, `${time12(g.date)} · ${g.location || 'location TBA'}`, ...rows.map(([k, ps]) => `${k} (${ps.length}): ${byPosition(ps)}`), `Check-ins: ${site}/game/${g.id}`].join('\n'),
      html: `<h2 style="margin:0 0 4px;font-family:Arial,sans-serif;color:#06331d">${esc(title)}</h2>`
        + `<p style="margin:0 0 12px;color:#555">${esc(time12(g.date))} · ${esc(g.location || 'location TBA')}</p>`
        + rows.map(([k, ps]) => `<p style="margin:0 0 8px"><b style="color:${k === 'IN' ? '#1a7f3c' : k === 'OUT' ? '#b3261e' : '#8a6d00'}">${k} (${ps.length})</b><br>${esc(byPosition(ps))}</p>`).join('')
        + `<p><a href="${site}/game/${g.id}" style="color:#06331d;font-weight:bold">Open the check-ins →</a></p>`,
    };
  });
  return {
    subject: `Game day: ${blocks.map((b) => b.title).join(' + ')}`,
    text: blocks.map((b) => b.text).join('\n\n') + '\n\n— Knights Hockey (sent to the captain and alternates)',
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${blocks.map((b) => b.html).join('<hr style="border:0;border-top:1px solid #ddd;margin:18px 0">')}<p style="color:#888;font-size:12px">Sent to the Knights captain and alternates on game days.</p></div>`,
  };
}
