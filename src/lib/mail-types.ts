import type { Lang } from './pricing.ts';

/** Which email: the gallery of an album, a saved quote, or an example for the Email page. */
export type MailRef = { kind: 'delivery'; id: string; note: string } | { kind: 'quote'; id: string } | { kind: 'sample'; what: 'delivery' | 'quote'; lang: Lang };

/** Someone already written down in the Studio, offered while typing an address. */
export interface KnownClient {
  name: string;
  email: string;
}
