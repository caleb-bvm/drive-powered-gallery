import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { randomId } from '@/lib/crypto';
import { PRESETS, type NamedPalette, type Palette } from '@/lib/palette';

export class PaletteError extends Error {}

/** The colours Michael kept to use again, oldest first. */
export async function savedPalettes(): Promise<NamedPalette[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.palettes).orderBy(asc(schema.palettes.createdAt));
  return rows.map(({ id, name, colors }) => ({ id, name, colors }));
}

async function freeName(raw: string, except?: string) {
  const name = String(raw).replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name) throw new PaletteError('Write a name for the palette.');
  const same = [...PRESETS, ...(await savedPalettes())].find((x) => x.id !== except && x.name.toLowerCase() === name.toLowerCase());
  if (same) throw new PaletteError(`There is already a palette called "${same.name}".`);
  return name;
}

export async function createPalette(rawName: string, colors: Palette): Promise<NamedPalette> {
  const name = await freeName(rawName);
  const db = await getDb();
  const id = randomId(9);
  await db.insert(schema.palettes).values({ id, name, colors });
  return { id, name, colors };
}

export async function editPalette(id: string, rawName: string, colors: Palette): Promise<NamedPalette> {
  const name = await freeName(rawName, id);
  const db = await getDb();
  const done = await db.update(schema.palettes).set({ name, colors }).where(eq(schema.palettes.id, id)).returning({ id: schema.palettes.id });
  if (!done.length) throw new PaletteError('That palette is no longer there.');
  return { id, name, colors };
}

export async function deletePalette(id: string) {
  const db = await getDb();
  await db.delete(schema.palettes).where(eq(schema.palettes.id, id));
}
