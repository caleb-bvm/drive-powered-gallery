'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getAdmin, requireAdmin, setAdmin, wrongPassword } from '@/lib/admin';
import { getDrive } from '@/lib/drive';
import { GoogleDrive } from '@/lib/drive/google';
import { env } from '@/lib/env';
import { fileSettings, hashPassword, saveSettings, settings } from '@/lib/settings';
import { tryAddress, tryDrive, tryGoogleClient } from '@/lib/settings-check';
import { cleanAddress, cleanClientId, cleanDriveKey, cleanEmails, folderIdFrom, PASSWORD_MIN, SettingError } from '@/lib/settings-format';

/*
 * Studio > Settings. Two rules keep the way in open, since Caleb can't reach
 * the server: everything is tried before it is saved, and what Google sign-in
 * depends on asks for the Studio password, which proves he can still get in
 * without Google. No action gives back a password, a secret or a key.
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => {
  if (e instanceof SettingError) return { ok: false, error: e.message };
  // only its message: what was typed could be in the rest
  console.error('[settings]', e instanceof Error ? e.message : 'failed');
  return { ok: false, error: 'Something went wrong and nothing was saved. Try again.' };
};

async function provePassword(typed: string) {
  if (!(await settings()).password) throw new SettingError('Create a Studio password first, in this same page. It is your way in if Google fails.');
  const wrong = await wrongPassword(String(typed));
  if (wrong) throw new SettingError(wrong === 'Wrong password.' ? 'That is not the Studio password.' : wrong);
}

/** The address the Studio is open at, as the browser says it. */
const here = async () => (await headers()).get('origin') ?? '';

const done = () => {
  revalidatePath('/studio', 'layout');
  revalidatePath('/', 'layout');
};

const callback = (site: string) => `${site}/api/auth/google/callback`;

/** An account that is signed in with Google can't take itself off the list by mistake. */
async function keepsMe(emails: string[]) {
  const me = await getAdmin();
  if (me?.method === 'google' && !emails.includes(me.email.toLowerCase())) throw new SettingError(`You are signed in as ${me.email}, and it is not on the list. To take it off, sign in with the password or another account first.`);
}

export async function saveAddress(raw: string, password: string): Promise<Result<{ url: string }>> {
  try {
    await requireAdmin();
    const at = await here();
    const url = cleanAddress(String(raw), at);
    await provePassword(password);
    await tryAddress(url, at);
    await saveSettings({ address: url });
    done();
    return { ok: true, url };
  } catch (e) {
    return fail(e);
  }
}

export async function saveGoogle(v: { emails: string; clientId: string; secret: string }, password: string): Promise<Result> {
  try {
    await requireAdmin();
    const s = await settings();
    const emails = cleanEmails(String(v.emails));
    const id = cleanClientId(String(v.clientId));
    const secret = String(v.secret).trim() || (id === s.googleClientId ? s.googleClientSecret : '');
    if (!secret) throw new SettingError('Paste the client secret too: each client has its own.');
    await keepsMe(emails);
    await provePassword(password);
    const other = id !== s.googleClientId || secret !== s.googleClientSecret;
    if (other) await tryGoogleClient(id, secret, callback(s.siteUrl));
    // only what changed, so the rest keeps following the file
    await saveSettings({ ...(emails.join() !== s.adminEmails.join() && { admins: emails.join() }), ...(other && { google: JSON.stringify([id, secret]) }) });
    done();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function savePassword(current: string, next: string): Promise<Result> {
  try {
    const me = await requireAdmin();
    const s = await settings();
    // who came in with Google may not know it, and this is how to get one
    if (s.password && me.method !== 'google') await provePassword(current);
    const typed = String(next);
    if (typed.length < PASSWORD_MIN) throw new SettingError(`Use at least ${PASSWORD_MIN} characters.`);
    if (typed.length > 200) throw new SettingError('Use up to 200 characters.');
    await saveSettings({ password: await hashPassword(typed) });
    // every session of the old password ends, except this one
    if (me.method !== 'google') await setAdmin(me.email, 'password');
    done();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** `key`: the text of the file Google gives; empty = the present one. */
export async function saveDrive(folder: string, key: string): Promise<Result<{ name: string }>> {
  try {
    await requireAdmin();
    const s = await settings();
    const id = folderIdFrom(String(folder));
    const other = key ? cleanDriveKey(String(key).slice(0, 20_000)).json : null;
    if (!other && !s.from.driveKey) throw new SettingError('Choose the file of the key too.');
    const { name } = await tryDrive(id, other ?? s.driveKey ?? env.serviceAccountJson, !!other);
    await saveSettings({ ...(id !== s.driveFolderId && { driveFolder: id }), ...(other && { driveKey: other }) });
    done();
    return { ok: true, name };
  } catch (e) {
    return fail(e);
  }
}

/** Whether Drive answers right now, for the lamp of its card. */
export async function driveNow(): Promise<Result<{ name: string }>> {
  try {
    await requireAdmin();
    const d = await getDrive();
    return { ok: true, name: d instanceof GoogleDrive ? (await d.check()).name : 'sample folders' };
  } catch (e) {
    return fail(e);
  }
}

/** Forget what was saved here and follow the file of the server again, if what it says works. */
export async function backToFile(what: 'address' | 'google' | 'drive', password: string): Promise<Result> {
  try {
    await requireAdmin();
    const f = fileSettings();
    if (what === 'drive') {
      if (f.driveMode === 'google') {
        const s = await settings();
        await tryDrive(f.driveFolderId, env.serviceAccountJson, s.driveKey !== null);
      } else if (env.isProd) throw new SettingError('The file of the server has no Google Drive.');
      await saveSettings({ driveFolder: null, driveKey: null });
    } else {
      await provePassword(password);
      if (what === 'address') {
        const at = await here();
        await tryAddress(cleanAddress(f.siteUrl, at), at);
        await saveSettings({ address: null });
      } else {
        if (!f.from.google || !f.from.admins) throw new SettingError('The file of the server has no Google sign-in.');
        await keepsMe(f.adminEmails);
        await tryGoogleClient(f.googleClientId, f.googleClientSecret, callback((await settings()).siteUrl));
        await saveSettings({ google: null, admins: null });
      }
    }
    done();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
