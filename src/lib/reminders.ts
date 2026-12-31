import 'server-only';
import { and, eq, gt, isNotNull, lte, or, isNull, ne } from 'drizzle-orm';
import { logEvent } from '@/lib/albums';
import { getDb, schema } from '@/lib/db';
import { isLocalUrl } from '@/lib/email/frame';
import { siteUrl } from '@/lib/settings';
import { MailError, sendMail } from '@/lib/mail';
import { buildMail } from '@/lib/outbox';
import { goodHour, REMIND_DAYS, reminderDue } from '@/lib/reminder';

const { albums, events } = schema;

/** Send every reminder that is due. Each one is claimed first, so it can never go twice. */
export async function sendReminders(now = new Date()): Promise<number> {
  if (!goodHour(now) || isLocalUrl(await siteUrl())) return 0;
  const db = await getDb();
  const soon = await db
    .select()
    .from(albums)
    .where(and(eq(albums.status, 'live'), eq(albums.reminder, true), isNotNull(albums.deliveredAt), gt(albums.expiresAt, now), lte(albums.expiresAt, new Date(now.getTime() + REMIND_DAYS * 864e5))));
  let sent = 0;
  for (const a of soon.filter((x) => reminderDue(x, now))) {
    const claimed = await db
      .update(albums)
      .set({ remindedFor: a.expiresAt })
      // switched off, extended or already claimed since it was read: leave it
      .where(and(eq(albums.id, a.id), eq(albums.reminder, true), eq(albums.status, 'live'), eq(albums.expiresAt, a.expiresAt), or(isNull(albums.remindedFor), ne(albums.remindedFor, a.expiresAt))))
      .returning({ id: albums.id });
    if (!claimed.length) continue;
    try {
      const m = await buildMail({ kind: 'reminder', id: a.id });
      if (m.blocked) throw new MailError(m.blocked, true);
      await sendMail({ ...m, to: a.clientEmail });
      await logEvent(a.id, 'reminded', a.clientEmail);
      sent++;
    } catch (e) {
      // surely not sent: free it for the next round. In doubt, better none than two.
      const again = !(e instanceof MailError) || e.unsent;
      if (again) await db.update(albums).set({ remindedFor: a.remindedFor }).where(eq(albums.id, a.id));
      const [told] = await db
        .select({ id: events.id })
        .from(events)
        .where(and(eq(events.albumId, a.id), eq(events.type, 'reminder_failed'), gt(events.createdAt, new Date(now.getTime() - 864e5))))
        .limit(1);
      if (!told) await logEvent(a.id, 'reminder_failed', e instanceof MailError ? e.message : 'It could not be prepared.');
      console.error('[reminder]', a.id, e instanceof Error ? e.message : e);
    }
  }
  return sent;
}

const g = globalThis as unknown as { __mgReminders?: boolean };

/** Look every half hour while the server runs. */
export function startReminders() {
  if (g.__mgReminders) return;
  g.__mgReminders = true;
  let busy = false;
  const look = async () => {
    if (busy) return;
    busy = true;
    await sendReminders().catch((e) => console.error('[reminder]', e));
    busy = false;
  };
  setTimeout(look, 60_000).unref();
  setInterval(look, 30 * 60_000).unref();
}
