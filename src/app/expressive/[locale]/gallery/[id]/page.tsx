import type { Metadata, Viewport } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Gallery } from '@/components/m3/gallery/Gallery';
import { Page } from '@/components/m3/Page';
import { Footer } from '@/components/m3/site/Footer';
import { galleryMetadata, galleryThemeColor, loadGallery } from '@/lib/gallery-page';
import { gallerySchemeCss } from '@/lib/m3-scheme';
import '@/components/m3/gallery/gallery.css';
import '@/components/m3/gallery/show.css';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  return galleryMetadata(locale, id);
}

export async function generateViewport({ params }: { params: Promise<{ id: string }> }): Promise<Viewport> {
  return { themeColor: await galleryThemeColor((await params).id), viewportFit: 'cover' };
}

/** A client's gallery: the same access, data and features as in the original interface, in the album's own colours. */
export default async function GalleryPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { data, palette } = await loadGallery(locale, id);
  return (
    <Page className="g-page">
      {/* the colours of this gallery, for as long as its page is open */}
      <style dangerouslySetInnerHTML={{ __html: gallerySchemeCss(palette) }} />
      <Gallery data={data} />
      <Footer />
    </Page>
  );
}
