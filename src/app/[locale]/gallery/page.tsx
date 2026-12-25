import { readFocus } from '@/lib/focus-store';
import { previewKey } from '@/lib/storage';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { currentGallery, hadGallerySession, previewUrl } from '@/lib/session';
import { getAlbumPhotos } from '@/lib/albums';
import type { GalleryData } from '@/lib/gallery-types';
import { allCategories } from '@/lib/categories-db';
import { categoryLabel } from '@/lib/categories';
import { GalleryView } from '@/components/site/GalleryView';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('galleryTitle'), robots: { index: false, follow: false } };
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const g = await currentGallery();
  // A cookie that no longer opens anything: the code changed or the gallery closed. Say so on the code page.
  if (!g) return redirect({ href: (await hadGallerySession()) ? { pathname: '/access', query: { s: 'ended' } } : '/access', locale });

  const { album, role } = g;
  const [{ chapters, photos, favourites }, categories] = await Promise.all([getAlbumPhotos(album.id), allCategories()]);
  const ready = photos.filter((p) => p.previewVersion > 0);
  const now = Date.now();
  const focus = await Promise.all(ready.map((p) => readFocus(previewKey(album.id, p.id, 'sm', p.previewVersion))));
  const data: GalleryData = {
    name: album.name,
    eventType: album.eventType,
    eventLabel: categoryLabel(album.eventType, locale, categories),
    eventDate: album.eventDate,
    place: album.place,
    expiresAt: album.expiresAt.toISOString(),
    role,
    allowZip: album.allowZip,
    chapters: chapters.filter((c) => ready.some((p) => p.chapterId === c.id)).map((c) => ({ id: c.id, name: c.name })),
    photos: ready.map((p, i) => ({
      id: p.id,
      name: p.name,
      chapterId: p.chapterId,
      w: p.width ?? 3,
      h: p.height ?? 2,
      size: p.sizeBytes,
      takenAt: p.takenAt ? p.takenAt.toISOString() : null,
      focus: focus[i] ?? undefined,
      sm: previewUrl(p.id, 'sm', p.previewVersion, now),
      lg: previewUrl(p.id, 'lg', p.previewVersion, now),
    })),
    favourites: favourites.filter((id) => ready.some((p) => p.id === id)),
  };
  return (
    <div className="room">
      <GalleryView data={data} />
      <SiteFooter />
    </div>
  );
}
