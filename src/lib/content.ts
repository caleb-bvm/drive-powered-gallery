import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { DEFAULT_CONTENT, type SiteContent } from '@/lib/content-types';
import { withFocus } from '@/lib/focus-store';
import { cleanUi } from '@/lib/interface';
import { settledPortfolio } from '@/lib/portfolio';
import { draftContent } from '@/lib/site-draft';
import { tidyContent } from '@/lib/tidy';

/** What visitors see. */
export const publishedContent = cache(async (): Promise<SiteContent> => {
  const db = await getDb();
  const [row] = await db.select().from(schema.siteContent).where(eq(schema.siteContent.id, 1));
  const data = (row?.data ?? {}) as Partial<SiteContent>;
  const merged = { ...DEFAULT_CONTENT, ...data };
  merged.services = { ...DEFAULT_CONTENT.services, ...data.services };
  merged.portfolio = settledPortfolio(merged, data.portfolio);
  // what was saved before may hold choices that are no longer there
  if (data.ui) merged.ui = cleanUi(data.ui);
  return withFocus(tidyContent(merged));
});

/** For the pages of the site: what is published or, inside the preview of the Studio, what is being edited. */
export const getContent = cache(async (): Promise<SiteContent> => (await draftContent()) ?? publishedContent());

export async function saveContent(content: SiteContent) {
  const data = tidyContent(content);
  const db = await getDb();
  await db
    .insert(schema.siteContent)
    .values({ id: 1, data, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.siteContent.id, set: { data, updatedAt: new Date() } });
}
