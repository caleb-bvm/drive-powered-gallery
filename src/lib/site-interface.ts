import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { draftContent } from '@/lib/site-draft';

/*
 * Whether this request is drawn with the Material 3 Expressive interface, for
 * src/proxy.ts, which sends it to one tree of pages or the other. The preview
 * of the Studio goes by what is being edited. If the answer can't be had, the
 * original interface is the one shown.
 *
 * This runs before every public page, and for each link a page loads ahead, so
 * the answer is kept for a moment and visits that come together share one
 * question. Publishing in the Studio replaces it, so the switch counts from the
 * next page anyone opens; the seconds are only for a change made outside it.
 */
const KEEP_MS = 3000;
const g = globalThis as unknown as { __mgInterface?: { on: Promise<boolean>; until: number } };

const keep = (on: Promise<boolean>) => (g.__mgInterface = { on, until: Date.now() + KEEP_MS });

/** Right after the site is saved. */
export const interfaceSaved = (on: boolean) => void keep(Promise.resolve(on));

async function ask(): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select({ on: sql<string | null>`${schema.siteContent.data}->'ui'->>'expressive'` })
    .from(schema.siteContent)
    .where(eq(schema.siteContent.id, 1));
  return row?.on === 'true';
}

async function published(): Promise<boolean> {
  const known = g.__mgInterface;
  if (known && Date.now() < known.until) return known.on;
  const mine = keep(ask());
  try {
    return await mine.on;
  } catch (e) {
    // a failure is not an answer: the next visit asks again
    if (g.__mgInterface === mine) g.__mgInterface = undefined;
    throw e;
  }
}

export async function isExpressive(): Promise<boolean> {
  try {
    const draft = await draftContent();
    return draft ? !!draft.ui?.expressive : await published();
  } catch (e) {
    console.error('Could not tell which interface is on:', e instanceof Error ? e.message : e);
    return false;
  }
}
