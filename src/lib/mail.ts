import 'server-only';
import { eq } from 'drizzle-orm';
import nodemailer from 'nodemailer';
import { decrypt, encrypt } from '@/lib/crypto';
import { getDb, schema } from '@/lib/db';
import { isEmail } from '@/lib/email/frame';
import { env } from '@/lib/env';
import { cleanMailServer, SettingError } from '@/lib/settings-format';

/*
 * Outgoing email, from Caleb's own mailbox. He connects it in the Studio
 * (Email); MAIL_USER and MAIL_PASSWORD in deploy/.env are used while nothing is
 * connected there. The app password is kept encrypted and no function here
 * gives it to a page.
 */

export class MailError extends Error {
  /** `unsent`: it surely did not go, so trying again can't send it twice. */
  constructor(
    message: string,
    readonly unsent = false,
  ) {
    super(message);
  }
}

interface Mailbox {
  user: string;
  password: string;
  host: string;
  port: number;
}

const GMAIL = { host: 'smtp.gmail.com', port: 465 };

const KEY = 'mail-password';

async function stored(): Promise<Mailbox | 'unreadable' | null> {
  const db = await getDb();
  const [row] = await db.select().from(schema.mailbox).where(eq(schema.mailbox.id, 1));
  if (!row) return null;
  try {
    return { user: row.address, password: decrypt(row.passwordEnc, KEY), host: row.host ?? env.mail.host, port: row.port ?? env.mail.port };
  } catch {
    // APP_SECRET is not the one it was encrypted with
    return 'unreadable';
  }
}

const fromSettings = (): Mailbox | null => (env.mail.user && env.mail.password ? { ...env.mail } : null);

export interface MailStatus {
  /** The address emails leave from; empty while there is none. */
  address: string;
  /** Connected in the Studio, or written in deploy/.env */
  source: 'studio' | 'settings' | null;
  /** Its outgoing server; null = Gmail's. */
  server: { host: string; port: number } | null;
  /** A password was saved but can't be read any more. */
  lost: boolean;
}

export async function mailStatus(): Promise<MailStatus> {
  const s = await stored();
  const server = ({ host, port }: { host: string; port: number }) => (host === GMAIL.host ? null : { host, port });
  if (s && s !== 'unreadable') return { address: s.user, source: 'studio', server: server(s), lost: false };
  const e = fromSettings();
  return { address: e?.user ?? '', source: e ? 'settings' : null, server: server(env.mail), lost: s === 'unreadable' };
}

function transport({ user, password, host, port }: Mailbox) {
  return nodemailer.createTransport({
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
}

const codeOf = (e: unknown) => (e as { code?: string }).code ?? '';

/** Try the address and its password against the mail server, and keep them only if it lets them in. Without a server it is Gmail. */
export async function connectMailbox(rawAddress: string, rawPassword: string, rawServer: { host: string; port: number | null } | null) {
  const user = String(rawAddress).trim().toLowerCase();
  if (!isEmail(user)) throw new MailError('Write your whole address, like name@gmail.com.');
  let server = GMAIL;
  try {
    if (rawServer) server = cleanMailServer(String(rawServer.host), rawServer.port);
  } catch (e) {
    throw e instanceof SettingError ? new MailError(e.message) : e;
  }
  const gmail = server.host === GMAIL.host;
  // Google shows app passwords in groups of four; the spaces don't count
  const password = gmail ? String(rawPassword).replace(/\s/g, '') : String(rawPassword);
  if (!password) throw new MailError(gmail ? 'Paste the app password.' : 'Write the password of the mailbox.');
  if (gmail && !/^[a-z]{16}$/i.test(password)) throw new MailError('That is not an app password. Google’s have 16 letters and no numbers; the password you sign in with doesn’t work here.');
  try {
    await transport({ user, password, ...server }).verify();
  } catch (e) {
    console.error('[mail] connect', codeOf(e));
    if (codeOf(e) === 'EAUTH') throw new MailError(gmail ? 'Google did not accept them. Check that the app password belongs to this address, or create a new one.' : 'The mail server did not accept that address with that password.');
    throw new MailError('The mail server did not answer, so nothing was saved. Try again in a moment.');
  }
  const db = await getDb();
  const row = { address: user, passwordEnc: encrypt(password, KEY), ...server, updatedAt: new Date() };
  await db.insert(schema.mailbox).values({ id: 1, ...row }).onConflictDoUpdate({ target: schema.mailbox.id, set: row });
}

export async function disconnectMailbox() {
  const db = await getDb();
  await db.delete(schema.mailbox).where(eq(schema.mailbox.id, 1));
}

export interface Picture {
  cid: string;
  filename: string;
  content: Buffer;
  contentType: 'image/jpeg' | 'image/png';
}

/** A document that goes with the message. */
export interface Attachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export async function sendMail(m: { to: string; subject: string; text: string; html: string; pictures: Picture[]; files: Attachment[] }) {
  const s = await stored();
  const box = s && s !== 'unreadable' ? s : fromSettings();
  if (!box) throw new MailError('Connect your mailbox first, in Email.', true);
  try {
    await transport(box).sendMail({
      from: { name: 'Caleb’s Gallery', address: box.user },
      to: { name: '', address: m.to },
      subject: m.subject,
      text: m.text,
      html: m.html,
      attachments: [
        ...m.pictures.map((p) => ({ cid: p.cid, filename: p.filename, content: p.content, contentType: p.contentType, contentDisposition: 'inline' as const })),
        ...m.files.map((f) => ({ ...f, contentDisposition: 'attachment' as const })),
      ],
    });
  } catch (e) {
    const code = codeOf(e);
    console.error('[mail]', code, e instanceof Error ? e.message : e);
    if (code === 'EAUTH') throw new MailError('Your mailbox refused the app password. Create a new one and save it in Email.', true);
    if (code === 'EENVELOPE') throw new MailError('The mailbox refused that address. Check it.');
    if (['ECONNECTION', 'ECONNREFUSED', 'EDNS', 'ENOTFOUND', 'ETLS'].includes(code)) throw new MailError('The mail server did not answer, so it was not sent. Try again in a moment.', true);
    throw new MailError('The email may not have been sent. Check your Sent folder before trying again.');
  }
}
