import 'server-only';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { inArray } from 'drizzle-orm';
import { decrypt, encrypt } from '@/lib/crypto';
import { getDb, schema } from '@/lib/db';
import { env } from '@/lib/env';

/*
 * The technical settings: what deploy/.env gives, with what is saved in
 * Studio > Settings on top. They are read on every use, so a change counts at
 * once and nothing has to restart. Every value is kept encrypted with
 * APP_SECRET. APP_SECRET itself, the database and the folders of the disk stay
 * in the file: they are needed before anything can be read from here.
 *
 * STUDIO_SETTINGS=off in deploy/.env leaves out what is saved here, in case a
 * wrong value ever closes the way in.
 */

export type SettingKey = 'address' | 'admins' | 'google' | 'password' | 'driveFolder' | 'driveKey';
/** Saved in the Studio, written in the file of the server, or nowhere. */
export type Source = 'studio' | 'file' | null;

const PURPOSE = 'server-settings';

export interface Settings {
  siteUrl: string;
  adminEmails: string[];
  googleClientId: string;
  googleClientSecret: string;
  /** A hash when it was saved in the Studio, the password itself when it comes from the file. Empty: none. */
  password: string;
  driveMode: 'mock' | 'google';
  driveFolderId: string;
  /** The key saved in the Studio; null = the one of the server (env.serviceAccountJson). */
  driveKey: string | null;
  from: Record<SettingKey, Source>;
  /** Something saved here can't be read any more, because APP_SECRET changed. */
  lost: boolean;
}

async function saved(): Promise<{ values: Partial<Record<SettingKey, string>>; lost: boolean }> {
  if (env.ignoreStudioSettings) return { values: {}, lost: false };
  const db = await getDb();
  const rows = await db.select().from(schema.serverSettings);
  const values: Partial<Record<SettingKey, string>> = {};
  let lost = false;
  for (const r of rows) {
    try {
      values[r.key as SettingKey] = decrypt(r.valueEnc, PURPOSE);
    } catch {
      lost = true;
    }
  }
  return { values, lost };
}

/** What the file of the server says, without anything of the Studio. */
export function fileSettings(): Settings {
  return {
    siteUrl: env.siteUrl,
    adminEmails: env.adminEmails,
    googleClientId: env.googleClientId,
    googleClientSecret: env.googleClientSecret,
    password: env.adminPassword,
    driveMode: env.driveMode,
    driveFolderId: env.driveRootFolderId,
    driveKey: null,
    from: {
      address: env.siteUrlSet ? 'file' : null,
      admins: env.adminEmails.length ? 'file' : null,
      google: env.googleClientId && env.googleClientSecret ? 'file' : null,
      password: env.adminPassword ? 'file' : null,
      driveFolder: env.driveRootFolderId ? 'file' : null,
      driveKey: env.hasServiceAccount ? 'file' : null,
    },
    lost: false,
  };
}

export async function settings(): Promise<Settings> {
  const { values: v, lost } = await saved();
  const s = fileSettings();
  s.lost = lost;
  if (v.address && URL.canParse(v.address)) (s.siteUrl = v.address), (s.from.address = 'studio');
  if (v.admins) (s.adminEmails = v.admins.split(',')), (s.from.admins = 'studio');
  if (v.google) {
    // the ID and its secret go together, never one from each place
    [s.googleClientId, s.googleClientSecret] = JSON.parse(v.google) as [string, string];
    s.from.google = 'studio';
  }
  if (v.password) (s.password = v.password), (s.from.password = 'studio');
  if (v.driveFolder) (s.driveFolderId = v.driveFolder), (s.from.driveFolder = 'studio');
  if (v.driveKey) (s.driveKey = v.driveKey), (s.from.driveKey = 'studio');
  if (v.driveFolder || v.driveKey) s.driveMode = 'google';
  return s;
}

export const siteUrl = async () => (await settings()).siteUrl;

/** Save several at once, or none. Null goes back to the file of the server. They must have been checked before. */
export async function saveSettings(changes: Partial<Record<SettingKey, string | null>>) {
  const db = await getDb();
  const all = Object.entries(changes) as [SettingKey, string | null][];
  const gone = all.filter(([, v]) => v === null).map(([k]) => k);
  await db.transaction(async (tx) => {
    if (gone.length) await tx.delete(schema.serverSettings).where(inArray(schema.serverSettings.key, gone));
    for (const [key, value] of all) {
      if (value === null) continue;
      const row = { valueEnc: encrypt(value, PURPOSE), updatedAt: new Date() };
      await tx.insert(schema.serverSettings).values({ key, ...row }).onConflictDoUpdate({ target: schema.serverSettings.key, set: row });
    }
  });
}

/* ---- the Studio password ------------------------------------------------- */

const scrypt = promisify(crypto.scrypt) as (password: string, salt: string, len: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('base64url');
  return `scrypt:${salt}:${(await scrypt(password, salt, 32)).toString('base64url')}`;
}

export async function passwordMatches(input: string, s: Settings): Promise<boolean> {
  if (!s.password) return false;
  if (s.from.password === 'studio') {
    const [, salt, hash] = s.password.split(':');
    return crypto.timingSafeEqual(await scrypt(input, salt, 32), Buffer.from(hash, 'base64url'));
  }
  const digest = (t: string) => crypto.createHash('sha256').update(t).digest();
  return crypto.timingSafeEqual(digest(input), digest(s.password));
}
