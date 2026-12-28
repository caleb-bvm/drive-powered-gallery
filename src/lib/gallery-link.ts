/*
 * The address that opens a gallery without typing its code: /access#<token>.
 * What follows # is never sent to a server, so it stays out of its logs. The
 * token is made and checked in albums.ts. Pure, shared with the browser and the tests.
 */
import type { Lang } from './pricing.ts';

/** <album id>.<32 hex digits>. It ends in a letter or a digit: chats cut other signs off the end of an address. */
const TOKEN = /^([\w-]{6,40})\.([0-9a-f]{32})$/;

export function readLinkToken(raw: string): { albumId: string; sig: string } | null {
  const m = TOKEN.exec(String(raw ?? ''));
  return m && { albumId: m[1], sig: m[2] };
}

/** The page where a gallery is opened, in the language of the client. */
export const accessUrl = (siteUrl: string, lang: Lang, hash = '') => `${siteUrl}${lang === 'en' ? '/en/access' : '/access'}${hash && `#${hash}`}`;
