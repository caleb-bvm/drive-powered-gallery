import type { Lang } from './pricing.ts';

/** Which email: the gallery of an album, the reminder that it closes, a saved quote, or an example for the Email page. */
export type MailRef = { kind: 'delivery'; id: string; note: string } | { kind: 'reminder'; id: string } | { kind: 'quote'; id: string } | { kind: 'sample'; what: SampleKind; lang: Lang };

export type SampleKind = 'delivery' | 'reminder' | 'quote';

/** Someone already written down in the Studio, offered while typing an address. */
export interface KnownClient {
  name: string;
  email: string;
}
