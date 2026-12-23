/* The fixed coverage photos as portfolio photos, titled by their coverage in both languages. */
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { COVERAGES } from '@/lib/coverage';
import { COVERAGE_PHOTOS } from '@/lib/photos';
import type { PagePhoto } from '@/lib/portfolio';

export function coveragePagePhotos(): PagePhoto[] {
  const out: PagePhoto[] = [];
  for (const cov of COVERAGES) {
    const ph = COVERAGE_PHOTOS[cov.id];
    const g = SERVICE_GROUPS.find((x) => x.id === cov.id);
    const title = { es: g?.es ?? cov.id, en: g?.en ?? cov.id };
    for (const img of [ph.wide, ph.card, ...ph.more]) if (img) out.push({ img, title });
  }
  return out;
}
