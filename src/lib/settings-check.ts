import 'server-only';
import crypto from 'node:crypto';
import { ne } from 'drizzle-orm';
import { hmac } from '@/lib/crypto';
import { getDb, schema } from '@/lib/db';
import { getDrive } from '@/lib/drive';
import { GoogleDrive } from '@/lib/drive/google';
import { SettingError } from './settings-format';

/*
 * Each setting is tried for real before it is saved: Caleb can't reach the
 * server to repair a wrong one.
 */

/** What /api/ping answers, which only this site can know. */
export const pingAnswer = (n: string) => hmac('ping', n);

/** The address must lead to this same site. The one the Studio is open at right now needs no trying. */
export async function tryAddress(url: string, here: string) {
  if (url === here) return;
  const n = crypto.randomBytes(18).toString('base64url');
  const answer = await fetch(`${url}/api/ping?n=${n}`, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    .then(async (r) => (r.ok ? (await r.text()).slice(0, 200) : r.status >= 300 && r.status < 400 ? 'moved' : ''))
    .catch(() => null);
  if (answer === pingAnswer(n)) return;
  if (answer === null) throw new SettingError('Nothing answered at that address, so it was not saved. The domain has to lead to this site first.');
  if (answer === 'moved') throw new SettingError('That address sends visitors to another one. Write the one they end up at.');
  throw new SettingError('Another site answers at that address, so it was not saved.');
}

/** Google says whether it knows the client before it looks at the code, so a made-up code is enough to ask. */
export async function tryGoogleClient(id: string, secret: string, redirectUri: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: 'check', client_id: id, client_secret: secret, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  const error = ((await res?.json().catch(() => null)) as { error?: string } | null)?.error;
  if (error === 'invalid_grant') return;
  if (error === 'invalid_client' || error === 'unauthorized_client') throw new SettingError('Google does not know that client ID with that secret. Copy both again.');
  if (error === 'redirect_uri_mismatch') throw new SettingError('Add the return address shown here to the client in Google, wait a few minutes and try again.');
  throw new SettingError('Google did not answer, so nothing was saved. Try again in a moment.');
}

/** Opens the folder with the key. With another key, every gallery must still be reachable, or its downloads would stop. */
export async function tryDrive(folderId: string, key: string, otherKey: boolean): Promise<{ name: string }> {
  const next = new GoogleDrive(folderId, key);
  const root = await next.check();
  if (!otherKey) return root;
  const now = await getDrive().catch(() => null);
  if (!(now instanceof GoogleDrive)) return root;
  const db = await getDb();
  const albums = await db.select({ name: schema.albums.name, folder: schema.albums.driveFolderId }).from(schema.albums).where(ne(schema.albums.status, 'closed'));
  const lost: string[] = [];
  for (let i = 0; i < albums.length; i += 5) {
    await Promise.all(
      albums.slice(i, i + 5).map(async (a) => {
        // a folder the present key can't open either is no reason to refuse the new one
        if (!(await next.canOpen(a.folder)) && (await now.canOpen(a.folder))) lost.push(a.name);
      }),
    );
  }
  if (lost.length) {
    const some = lost.slice(0, 4).join(', ') + (lost.length > 4 ? ` and ${lost.length - 4} more` : '');
    throw new SettingError(`This key can't open the folders of ${some}. Share them with its account first; if not, those clients could not download.`);
  }
  return root;
}
