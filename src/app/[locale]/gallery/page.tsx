import { redirect } from '@/i18n/navigation';
import { currentGallery, hadGallerySession } from '@/lib/session';

/** The old address of every gallery, still in saved shortcuts: it goes to the last one opened in this browser. */
export default async function LastGalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const g = await currentGallery();
  if (g) return redirect({ href: { pathname: '/gallery/[id]', params: { id: g.album.id } }, locale });
  return redirect({ href: (await hadGallerySession()) ? { pathname: '/access', query: { s: 'ended' } } : '/access', locale });
}
