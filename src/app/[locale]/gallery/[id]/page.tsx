import type { Metadata, Viewport } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { GalleryView } from '@/components/site/GalleryView';
import { SiteFooter } from '@/components/site/SiteFooter';
import { galleryMetadata, galleryThemeColor, loadGallery } from '@/lib/gallery-page';
import { themeCss } from '@/lib/palette';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  return galleryMetadata(locale, id);
}

export async function generateViewport({ params }: { params: Promise<{ id: string }> }): Promise<Viewport> {
  return { themeColor: await galleryThemeColor((await params).id) };
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { data, palette } = await loadGallery(locale, id);
  const theme = themeCss(palette);
  return (
    <div className="room">
      {/* the colours of this gallery, for as long as its page is open */}
      {theme && <style>{theme}</style>}
      <GalleryView data={data} />
      <SiteFooter plain />
    </div>
  );
}
