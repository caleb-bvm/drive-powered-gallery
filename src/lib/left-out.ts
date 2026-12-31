import type { FolderScan } from './drive/types.ts';

/** A photo of the Drive folder that Michael chose not to put in the album. */
export interface LeftOut {
  id: string;
  name: string;
}

/**
 * The folder without the photos he left out: a chapter with none left goes
 * too. `out` keeps only the ones that are still in the folder.
 */
export function leaveOut(scan: FolderScan, ids: Iterable<string>): { scan: FolderScan; out: LeftOut[] } {
  const no = new Set(ids);
  const out: LeftOut[] = [];
  const keep = <T extends { id: string; name: string }>(images: T[]) =>
    images.filter((i) => {
      if (!no.has(i.id)) return true;
      out.push({ id: i.id, name: i.name });
      return false;
    });
  const looseImages = keep(scan.looseImages);
  const chapters = scan.chapters.map((c) => ({ ...c, images: keep(c.images) })).filter((c) => c.images.length);
  const all = [...looseImages, ...chapters.flatMap((c) => c.images)];
  return { scan: { ...scan, looseImages, chapters, photoCount: all.length, totalBytes: all.reduce((n, i) => n + i.size, 0) }, out };
}
