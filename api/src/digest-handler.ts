// Scheduled (EventBridge, 13:00 and 14:00 UTC): the game-day email to the captain and alternates at 9 AM New York.
import { DynamoStore } from './store';
import { SesMailer, sendGameDayDigest } from './digest';

const store = new DynamoStore(process.env.TABLE_NAME!);
const mailer = new SesMailer(process.env.MAIL_FROM!);

export const handler = async () => {
  const r = await sendGameDayDigest({ store, mailer, now: new Date(), site: process.env.SITE_URL ?? 'https://deknightshockey.com' });
  console.log(JSON.stringify({ subject: r.subject, sent: r.sent.length, failed: r.failed.length, unlinked: r.unlinked, skipped: r.skipped }));
  return r;
};
