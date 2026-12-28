import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { DEFAULT_CONTENT, type SiteContent } from '@/lib/content-types';
import { withFocus } from '@/lib/focus-store';
import { draftContent } from '@/lib/site-draft';
import { tidyContent } from '@/lib/tidy';

/** What visitors see. */
export const publishedContent = cache(async (): Promise<SiteContent> => {
  const db = await getDb();
  const [row] = await db.select().from(schema.siteContent).where(eq(schema.siteContent.id, 1));
  if (!row) return DEFAULT_CONTENT;
  const data = row.data as Partial<SiteContent>;
  const merged = { ...DEFAULT_CONTENT, ...data };
  // Saved before the portfolio had its own section: it used the selected work's line
  const pf = data.portfolio;
  merged.portfolio = {
    intro: pf?.intro ?? merged.work.intro,
    photos: pf?.photos ?? [],
    hidden: pf?.hidden ?? [],
    ...(pf?.lead ? { lead: pf.lead } : {}),
  };
  merged.services = { ...DEFAULT_CONTENT.services, ...data.services };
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
