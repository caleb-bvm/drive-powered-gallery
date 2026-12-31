import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin';
import { albumCodes, albumEvents, eventCounts, getAlbum, getAlbumPhotos, linkToken } from '@/lib/albums';
import { previewUrl } from '@/lib/session';
import { siteUrl } from '@/lib/settings';
import { focusOf, readFocus } from '@/lib/focus-store';
import { previewKey } from '@/lib/storage';
import { allCategories, usedCategories } from '@/lib/categories-db';
import { cleanHeader, cleanIcon } from '@/lib/gallery-look';
import { savedPalettes } from '@/lib/palettes-db';
import { listClients } from '@/lib/quotes';
import { AlbumDetail } from '@/components/studio/AlbumDetail';

export const metadata = { title: 'Album' };

export default async function AlbumPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const album = await getAlbum(id);
  if (!album) notFound();
  const [codes, { photos, chapters, favourites }, events, counts, categories, used, palettes, clients] = await Promise.all([
    albumCodes(id),
    getAlbumPhotos(id),
    albumEvents(id),
    eventCounts(id),
    allCategories(),
    usedCategories(),
    savedPalettes(),
    listClients(),
  ]);
  const ready = photos.filter((p) => p.previewVersion > 0);
  // the cover always knows its subject; the rest, when it was found already
  const focus = await Promise.all(ready.map((p) => (p.id === album.coverPhotoId ? focusOf : readFocus)(previewKey(id, p.id, 'sm', p.previewVersion))));
  const thumbs = Object.fromEntries(ready.map((p) => [p.id, previewUrl(p.id, 'sm', p.previewVersion)]));

  return (
    <AlbumDetail
      siteUrl={await siteUrl()}
      album={{
        id: album.id,
        name: album.name,
        eventType: album.eventType,
        eventDate: album.eventDate,
        place: album.place,
        status: album.status,
        expiresAt: album.expiresAt.toISOString(),
        allowZip: album.allowZip,
        emailLang: album.emailLang,
        photoCount: album.photoCount,
        processed: album.processedCount,
        publishError: album.publishError,
        driveFolderName: album.driveFolderName,
        coverPhotoId: album.coverPhotoId,
        coverFocus: album.coverFocus,
        customOrder: album.customOrder,
        leftOut: album.leftOut,
        palette: album.palette,
        header: cleanHeader(album.header),
        icon: cleanIcon(album.icon),
        clientEmail: album.clientEmail,
        deliveryNote: album.deliveryNote,
        deliveredAt: album.deliveredAt?.toISOString() ?? null,
        reminder: album.reminder,
        remindedFor: album.remindedFor?.toISOString() ?? null,
      }}
      clients={clients.map(({ name, email }) => ({ name, email }))}
      categories={categories}
      used={used}
      palettes={palettes}
      code={codes.client ?? ''}
      guestCode={codes.guest}
      link={linkToken(album)}
      linkOn={album.linkOn}
      counts={{ unlocks: counts.unlock ?? 0, zips: counts.zip ?? 0, singles: counts.download ?? 0 }}
      photos={ready.map((p, i) => ({ id: p.id, name: p.name, thumb: thumbs[p.id], large: previewUrl(p.id, 'lg', p.previewVersion), w: p.width ?? 3, h: p.height ?? 2, focus: focus[i] ?? undefined, chapter: chapters.find((c) => c.id === p.chapterId)?.name ?? '', chapterId: p.chapterId }))}
      chapters={chapters.map((c) => ({ id: c.id, name: c.name }))}
      favourites={favourites}
      events={events.map((e) => ({ id: e.id, type: e.type, detail: e.detail, at: e.createdAt.toISOString() }))}
    />
  );
}
