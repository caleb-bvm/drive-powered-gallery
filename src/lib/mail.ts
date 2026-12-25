import 'server-only';
import nodemailer from 'nodemailer';
import { env } from '@/lib/env';

/*
 * Outgoing email, from Caleb's own mailbox (Gmail unless MAIL_HOST says
 * otherwise). Off until MAIL_USER and MAIL_PASSWORD are in deploy/.env.
 */

export class MailError extends Error {}

export const mailReady = () => Boolean(env.mail.user && env.mail.password);

export async function sendMail(m: { to: string; subject: string; text: string; html: string }) {
  if (!mailReady()) throw new MailError('Email is not set up yet: add MAIL_USER and MAIL_PASSWORD to deploy/.env.');
  const { host, port, user, password } = env.mail;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Any other port starts plain, so insist on encryption except on this computer (tests)
    requireTLS: port !== 465 && host !== '127.0.0.1',
    auth: { user, pass: password },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  try {
    await transport.sendMail({ from: { name: 'Caleb’s Gallery', address: user }, to: { name: '', address: m.to }, subject: m.subject, text: m.text, html: m.html });
  } catch (e) {
    const code = (e as { code?: string }).code;
    console.error('[mail]', code, e instanceof Error ? e.message : e);
    if (code === 'EAUTH') throw new MailError('The mailbox refused the password. With Gmail, MAIL_PASSWORD must be an app password.');
    if (code === 'EENVELOPE') throw new MailError('The mailbox refused that address. Check the client’s email.');
    throw new MailError('The email may not have been sent. Check your Sent folder before trying again.');
  }
}
