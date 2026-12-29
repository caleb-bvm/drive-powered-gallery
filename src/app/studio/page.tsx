import Link from 'next/link';
import { inArray } from 'drizzle-orm';
import { requireAdminPage } from '@/lib/admin';
import { listAlbums } from '@/lib/albums';
import { getDb, schema } from '@/lib/db';
import { coverFocusOf } from '@/lib/focus-store';
import { focusPosition } from '@/lib/site-images';
import { previewUrl } from '@/lib/session';
import { allCategories } from '@/lib/categories-db';
import { categoryLabel } from '@/lib/categories';
import { AlbumsGrid, type AlbumCard } from '@/components/studio/AlbumsGrid';

export const metadata = { title: 'Albums' };

export default async function AlbumsPage() {
  await requireAdminPage();
  const [albums, categories] = await Promise.all([listAlbums(), allCategories()]);
  const coverIds = albums.map((a) => a.coverPhotoId).filter((x): x is string => !!x);
  const db = await getDb();
  const covers = coverIds.length ? await db.select().from(schema.photos).where(inArray(schema.photos.id, coverIds)) : [];
  const at = new Map(
    await Promise.all(
      covers.filter((p) => p.previewVersion).map(async (p) => {
        const focus = await coverFocusOf(albums.find((a) => a.coverPhotoId === p.id)!, p);
        return [p.id, focusPosition({ w: p.width ?? 3, h: p.height ?? 2, focus: focus ?? undefined })] as const;
      }),
    ),
  );
  const cards: AlbumCard[] = albums.map((a) => {
    const c = covers.find((p) => p.id === a.coverPhotoId);
    return {
      id: a.id,
      name: a.name,
      eventType: a.eventType,
      category: categoryLabel(a.eventType, 'en', categories),
      eventDate: a.eventDate,
      status: a.status,
      expiresAt: a.expiresAt.toISOString(),
      photoCount: a.photoCount,
      processed: a.processedCount,
      code: a.code,
      unlocks: a.unlocks,
      downloads: a.downloads,
      cover: c?.previewVersion ? previewUrl(c.id, 'sm', c.previewVersion) : null,
      coverAt: c && at.get(c.id),
    };
  });
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Albums</h1>
        </div>
        <Link className="pill solid only-narrow" href="/studio/new">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          New album
        </Link>
      </div>
      <AlbumsGrid albums={cards} />
    </main>
  );
}
