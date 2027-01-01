import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { draftContent } from '@/lib/site-draft';

/**
 * Whether this request is drawn with the Material 3 Expressive interface, for
 * src/proxy.ts, which sends it to one tree of pages or the other. It asks the
 * database every time, so the switch in the Studio counts from the next page
 * anyone opens; the preview of the Studio goes by what is being edited. If the
 * answer can't be had, the original interface is the one shown.
 */
export async function isExpressive(): Promise<boolean> {
  try {
    const draft = await draftContent();
    if (draft) return !!draft.ui?.expressive;
    const db = await getDb();
    const [row] = await db
      .select({ on: sql<string | null>`${schema.siteContent.data}->'ui'->>'expressive'` })
      .from(schema.siteContent)
      .where(eq(schema.siteContent.id, 1));
    return row?.on === 'true';
  } catch (e) {
    console.error('Could not tell which interface is on:', e instanceof Error ? e.message : e);
    return false;
  }
}
