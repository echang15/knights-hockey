// Game-day email to the captain and alternates (shared/digest.ts writes it). Runs from a 9 AM schedule, or "send now" in Admin.
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import type { Checkin, Game, Player, Team } from '../../shared/types';
import { gameDayDigest, nyDate, nyHour } from '../../shared/digest';
import { allLinks } from './links';
import type { Store } from './store';

export interface Mailer { send(to: string, subject: string, text: string, html: string): Promise<void> }

export class SesMailer implements Mailer {
  private ses = new SESv2Client({});
  constructor(private from: string) {}
  async send(to: string, subject: string, text: string, html: string) {
    await this.ses.send(new SendEmailCommand({
      FromEmailAddress: this.from, Destination: { ToAddresses: [to] },
      Content: { Simple: { Subject: { Data: subject }, Body: { Text: { Data: text }, Html: { Data: html } } } },
    }));
  }
}

/** Local dev: print instead of sending. */
export class LogMailer implements Mailer {
  async send(to: string, subject: string, text: string) { console.log(`\n--- email to ${to}: ${subject}\n${text}\n---`); }
}

export interface DigestResult { subject?: string; sent: string[]; failed: string[]; unlinked: string[]; skipped?: string }

/**
 * Sends today's game-day email (New York date) to each active captain/alternate whose account is linked to them.
 * Only at 9 AM New York time unless `force` (Admin's "send now"). One email per person, so one bad address can't block the rest.
 */
export async function sendGameDayDigest(o: { store: Store; mailer: Mailer; now: Date; site: string; force?: boolean }): Promise<DigestResult> {
  const empty = { sent: [], failed: [], unlinked: [] };
  if (!o.force && nyHour(o.now) !== 9) return { ...empty, skipped: 'not 9 AM in New York' };
  const [games, players, checkins, teams, links] = await Promise.all([
    o.store.list('games'), o.store.list('players'), o.store.list('checkins'), o.store.list('teams'), allLinks(o.store)]);
  const d = gameDayDigest(nyDate(o.now), games as unknown as Game[], players as unknown as Player[], checkins as unknown as Checkin[], teams as unknown as Team[], o.site);
  if (!d) return { ...empty, skipped: 'no game today' };
  const captains = (players as unknown as Player[]).filter((p) => p.captain && !p.retired);
  const res: DigestResult = { subject: d.subject, sent: [], failed: [], unlinked: [] };
  for (const p of captains) {
    const emails = links.filter((l) => l.playerId === p.id).map((l) => l.email);
    if (!emails.length) { res.unlinked.push(p.name); continue; }
    for (const to of emails) {
      try { await o.mailer.send(to, d.subject, d.text, d.html); res.sent.push(to); }
      catch (e) { console.error('digest send failed', (e as Error).message); res.failed.push(to); }
    }
  }
  return res;
}
