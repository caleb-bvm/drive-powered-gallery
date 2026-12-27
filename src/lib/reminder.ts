/*
 * The one automatic email: a gallery is about to close. When it goes, decided
 * here; reminders.ts sends it. Pure, shared with the Studio and the tests.
 */
import { isEmail } from './email/frame.ts';

export const REMIND_DAYS = 7;

export interface ReminderFacts {
  reminder: boolean;
  status: string;
  expiresAt: Date | string;
  clientEmail: string;
  /** The last time the gallery was emailed from the Studio. */
  deliveredAt: Date | string | null;
  /** The closing date the client was already reminded of. */
  remindedFor: Date | string | null;
}

const ms = (d: Date | string) => new Date(d).getTime();
export const remindAt = (expiresAt: Date | string) => new Date(ms(expiresAt) - REMIND_DAYS * 864e5);

/**
 * off: turned off. closed: nothing to remind of. sent: done for this closing
 * date; extending the gallery arms it again. undelivered: the client never got
 * the gallery by email, so a reminder would be the first they hear of it.
 * late: the gallery itself was sent in its last days, with the date in it.
 */
export type ReminderState = 'off' | 'closed' | 'sent' | 'undelivered' | 'late' | 'waiting';

export function reminderState(a: ReminderFacts, now = new Date()): ReminderState {
  if (a.status === 'closed' || ms(a.expiresAt) <= now.getTime()) return 'closed';
  if (a.remindedFor && ms(a.remindedFor) === ms(a.expiresAt)) return 'sent';
  if (!a.reminder) return 'off';
  if (!a.deliveredAt || !isEmail(a.clientEmail)) return 'undelivered';
  if (ms(a.deliveredAt) >= remindAt(a.expiresAt).getTime()) return 'late';
  return 'waiting';
}

export const reminderDue = (a: ReminderFacts, now = new Date()) => a.status === 'live' && reminderState(a, now) === 'waiting' && now >= remindAt(a.expiresAt);

/** Nobody gets an automatic email at night: from 8 to 19 in El Salvador (UTC-6, no summer time). */
export const goodHour = (now = new Date()) => {
  const h = (now.getUTCHours() + 18) % 24;
  return h >= 8 && h < 19;
};
