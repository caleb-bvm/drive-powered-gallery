import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hmac, sign, verify } from '@/lib/crypto';
import { env } from '@/lib/env';
import { isBlocked, recordAttempt } from '@/lib/ratelimit';
import { clientIp } from '@/lib/request';
import { passwordMatches, settings, type Settings } from '@/lib/settings';

/*
 * Studio sign-in. Google (an OAuth client and the accounts allowed) and a
 * password can each be turned on, in Studio > Settings or in deploy/.env, and
 * both show on the sign-in page when both are set. In local development with
 * neither, a one-click dev sign-in is offered.
 */

const COOKIE = 'mg_admin';
const TTL = 14 * 24 * 3600 * 1000;

export type AuthMethod = 'google' | 'password' | 'dev';

export async function authMethods(known?: Settings) {
  const s = known ?? (await settings());
  const google = Boolean(s.googleClientId && s.googleClientSecret);
  const password = s.password.length > 0;
  return { google, password, dev: !google && !password && !env.isProd };
}

/** Changes whenever the password changes, so old password sessions end. */
const passwordTag = (s: Settings) => hmac('admin-password', s.password).slice(0, 16);

export async function setAdmin(email: string, m: AuthMethod) {
  const payload = { email, m, exp: Date.now() + TTL, ...(m === 'password' ? { pt: passwordTag(await settings()) } : {}) };
  (await cookies()).set(COOKIE, sign('admin', payload), {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: TTL / 1000,
  });
}

export async function clearAdmin() {
  (await cookies()).delete(COOKIE);
}

export async function getAdmin(): Promise<{ email: string; method: AuthMethod } | null> {
  const p = verify<{ email: string; m?: AuthMethod; pt?: string; exp: number }>('admin', (await cookies()).get(COOKIE)?.value);
  if (!p) return null;
  // A session only lasts while the method that created it is still switched on
  const s = await settings();
  const on = await authMethods(s);
  if (p.m === 'google' && !(on.google && s.adminEmails.includes(p.email.toLowerCase()))) return null;
  if (p.m === 'password' && !(on.password && p.pt === passwordTag(s))) return null;
  if (p.m === 'dev' && !on.dev) return null;
  if (!p.m) return null;
  return { email: p.email, method: p.m };
}

/** For Studio pages: send strangers to the sign-in page. */
export async function requireAdminPage() {
  const a = await getAdmin();
  if (!a) redirect('/studio/login');
  return a;
}

/** For server actions and API routes. */
export async function requireAdmin() {
  const a = await getAdmin();
  if (!a) throw new Error('Not signed in');
  return a;
}

/** Tries the Studio password. Null = right; if not, what to tell whoever typed it. Same throttle as access codes, kept per IP: 5 wrong tries in 15 minutes. */
export async function wrongPassword(input: string): Promise<string | null> {
  const key = `studio:${await clientIp()}`;
  if (await isBlocked(key, key)) return 'Too many tries. Wait 15 minutes and try again.';
  await new Promise((r) => setTimeout(r, 400));
  const ok = await passwordMatches(input, await settings());
  await recordAttempt(key, key, ok);
  return ok ? null : 'Wrong password.';
}
