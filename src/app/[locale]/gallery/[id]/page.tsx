import { readFocus } from '@/lib/focus-store';
import { previewKey } from '@/lib/storage';
import type { Metadata, Viewport } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { galleryFor, hadGallerySession, previewUrl } from '@/lib/session';
import { getAlbumPhotos } from '@/lib/albums';
import type { GalleryData } from '@/lib/gallery-types';
import { allCategories } from '@/lib/categories-db';
import { categoryLabel } from '@/lib/categories';
import { GalleryView } from '@/components/site/GalleryView';
import { SiteFooter } from '@/components/site/SiteFooter';
import { cleanHeader, cleanIcon, iconUrl } from '@/lib/gallery-look';
import { ORIGINAL, themeCss } from '@/lib/palette';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  const g = await galleryFor(id);
  const icon = cleanIcon(g?.album.icon);
  const url = (size: number | 'svg') => iconUrl(icon!, g!.album.palette, size);
  return {
    // its own name and icon tell it apart from the other galleries of the same person
    title: g?.album.name ?? t('galleryTitle'),
    robots: { index: false, follow: false },
    ...(icon && {
      icons: {
        icon: [
          { url: url('svg'), type: 'image/svg+xml', sizes: 'any' },
          { url: url(192), type: 'image/png', sizes: '192x192' },
        ],
        apple: { url: url(180), sizes: '180x180' },
      },
    }),
    // the name under the shortcut; it still opens in the browser, where the code was typed
    ...(g && { appleWebApp: { capable: false, title: g.album.name } }),
  };
}

/** The bar of the phone's browser takes the background of the gallery. */
export async function generateViewport({ params }: { params: Promise<{ id: string }> }): Promise<Viewport> {
  const g = await galleryFor((await params).id);
  return { themeColor: (g?.album.palette ?? ORIGINAL).ground };
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const g = await galleryFor(id);
  // A cookie that no longer opens anything: the code changed or the gallery closed. Say so on the code page.
  if (!g) return redirect({ href: (await hadGallerySession(id)) ? { pathname: '/access', query: { s: 'ended' } } : '/access', locale });

  const { album, role } = g;
  const [{ chapters, photos, favourites }, categories] = await Promise.all([getAlbumPhotos(album.id), allCategories()]);
  const ready = photos.filter((p) => p.previewVersion > 0);
  const now = Date.now();
  const focus = await Promise.all(ready.map((p) => readFocus(previewKey(album.id, p.id, 'sm', p.previewVersion))));
  const data: GalleryData = {
    id: album.id,
    name: album.name,
    eventType: album.eventType,
    eventLabel: categoryLabel(album.eventType, locale, categories),
    eventDate: album.eventDate,
    place: album.place,
    expiresAt: album.expiresAt.toISOString(),
    role,
    header: cleanHeader(album.header),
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
  const theme = themeCss(album.palette);
  return (
    <div className="room">
      {/* the colours of this gallery, for as long as its page is open */}
      {theme && <style>{theme}</style>}
      <GalleryView data={data} />
      <SiteFooter plain />
    </div>
  );
}
