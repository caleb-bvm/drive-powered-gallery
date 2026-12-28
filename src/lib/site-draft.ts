import 'server-only';
import { headers } from 'next/headers';
import { getAdmin } from '@/lib/admin';
import type { SiteContent } from '@/lib/content-types';
import { tidyContent } from '@/lib/tidy';

/*
 * What is being edited in Studio > Site, before it is published. It is kept in
 * memory only: the Studio sends it again with every change. The public pages
 * draw it when, and only when, the Studio opens them inside its own preview
 * frame; everyone else, and the photographer in a normal tab, sees what is published.
 */
const g = globalThis as unknown as { __mgSiteDraft?: SiteContent };

export function keepDraft(content: SiteContent) {
  g.__mgSiteDraft = tidyContent(content);
}

export async function draftContent(): Promise<SiteContent | null> {
  if (!g.__mgSiteDraft) return null;
  const h = await headers();
  if (h.get('sec-fetch-dest') !== 'iframe' || !new URL(h.get('referer') || 'http://x/').pathname.startsWith('/studio/site')) return null;
  return (await getAdmin()) ? g.__mgSiteDraft : null;
}
