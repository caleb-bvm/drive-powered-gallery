import 'server-only';
import { and, asc, eq, gt } from 'drizzle-orm';
import { getAlbum } from '@/lib/albums';
import { getDb, schema } from '@/lib/db';
import { readFocus } from '@/lib/focus-store';
import { galleryRoles, type Roles } from '@/lib/m3-scheme';
import { previewUrl } from '@/lib/session';
import { focusPosition } from '@/lib/site-images';
import { previewKey } from '@/lib/storage';

export interface Dress {
  roles: Partial<Roles>;
  dark: boolean;
  photos: { src: string; focus: string }[];
}

/** How many photos go around the cover. */
const AROUND = 4;

/** What the reveal of a gallery wears: its colours and some photos from all along it. Only for whoever has just opened it. */
export async function dress(albumId: string): Promise<Dress> {
  try {
    const album = await getAlbum(albumId);
    const db = await getDb();
    const { id, previewVersion, width, height } = schema.photos;
    const all = await db
      .select({ id, v: previewVersion, w: width, h: height })
      .from(schema.photos)
      .where(and(eq(schema.photos.albumId, albumId), gt(previewVersion, 0)))
      .orderBy(asc(schema.photos.sort));
    const rest = all.filter((p) => p.id !== album?.coverPhotoId);
    const some = rest.length <= AROUND ? rest : Array.from({ length: AROUND }, (_, i) => rest[Math.floor(((i + 0.5) / AROUND) * rest.length)]);
    const photos = await Promise.all(
      some.map(async (p) => ({
        src: previewUrl(p.id, 'sm', p.v),
        focus: focusPosition({ w: p.w ?? 3, h: p.h ?? 2, focus: (await readFocus(previewKey(albumId, p.id, 'sm', p.v))) ?? undefined }),
      })),
    );
    return { ...galleryRoles(album?.palette ?? null), photos };
  } catch (e) {
    // the gallery is open already: it can do without this
    console.error('[reveal]', e);
    return { roles: {}, dark: false, photos: [] };
  }
}
