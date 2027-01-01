import { toLastGallery } from '@/lib/gallery-page';

/** The old address of every gallery, still in saved shortcuts: it goes to the last one opened in this browser. */
export default async function LastGalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  return toLastGallery((await params).locale);
}
