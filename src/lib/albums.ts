import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { getDrive, type FolderScan } from '@/lib/drive';
import { getStore, previewKey } from '@/lib/storage';
import { saveFocus } from '@/lib/focus-store';
import { inTime, makePreviews, streamToBuffer } from '@/lib/images';
import { decrypt, encrypt, hmac, randomId } from '@/lib/crypto';
import { isValidCodeFormat, normalizeCode } from '@/lib/codes';
import { readLinkToken } from '@/lib/gallery-link';
import { leaveOut } from '@/lib/left-out';
import { manualOrder, syncedOrder } from '@/lib/photo-order';
import type { Focus } from '@/lib/content-types';
import type { HeaderId } from '@/lib/gallery-look';
import type { Palette } from '@/lib/palette';

export type AlbumRow = typeof schema.albums.$inferSelect;
export type PhotoRow = typeof schema.photos.$inferSelect;

export const codeHash = (code: string) => hmac('access-code', normalizeCode(code));

export async function logEvent(albumId: string, type: string, detail = '') {
  const db = await getDb();
  await db.insert(schema.events).values({ albumId, type, detail: detail.slice(0, 300) });
}

/* ---- codes ------------------------------------------------------------- */

/** Is this code already used by another album (client or guest code)? */
export async function codeOwner(code: string): Promise<{ albumId: string; albumName: string } | null> {
  const db = await getDb();
  const rows = await db
    .select({ albumId: schema.albums.id, albumName: schema.albums.name })
    .from(schema.accessCodes)
    .innerJoin(schema.albums, eq(schema.albums.id, schema.accessCodes.albumId))
    .where(eq(schema.accessCodes.hash, codeHash(code)))
    .limit(1);
  return rows[0] ?? null;
}

export async function albumCodes(albumId: string): Promise<{ client: string | null; guest: string | null }> {
  const db = await getDb();
  const rows = await db.select().from(schema.accessCodes).where(eq(schema.accessCodes.albumId, albumId));
  const pick = (role: string) => {
    const r = rows.find((x) => x.role === role);
    return r ? decrypt(r.codeEnc) : null;
  };
  return { client: pick('client'), guest: pick('guest') };
}

class CodeError extends Error {}
export { CodeError };

async function assertUsable(code: string, exceptAlbumId?: string) {
  if (!isValidCodeFormat(code)) throw new CodeError('The code must be exactly 6 letters or numbers.');
  const owner = await codeOwner(code);
  if (owner && owner.albumId !== exceptAlbumId) throw new CodeError(`Already used by ${owner.albumName}. Pick another.`);
}

/** Replace an album's code for a role. Bumps the version so old sessions end. */
export async function setCode(albumId: string, role: 'client' | 'guest', rawCode: string | null) {
  const db = await getDb();
  const code = rawCode ? normalizeCode(rawCode) : null;
  if (code) await assertUsable(code, albumId);
  if (code) {
    const other = await albumCodes(albumId);
    if ((role === 'client' && other.guest === code) || (role === 'guest' && other.client === code)) {
      throw new CodeError('The guest code must be different from the client code.');
    }
  }
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.accessCodes)
      .where(and(eq(schema.accessCodes.albumId, albumId), eq(schema.accessCodes.role, role)));
    if (code) await tx.insert(schema.accessCodes).values({ hash: codeHash(code), albumId, role, codeEnc: encrypt(code) });
    await tx
      .update(schema.albums)
      .set({ codeVersion: sql`${schema.albums.codeVersion} + 1`, updatedAt: new Date() })
      .where(eq(schema.albums.id, albumId));
  });
}

/* ---- the link that needs no code ---------------------------------------- */

/** Made from the album and the version of its link, so nothing secret is stored and every gallery already has one. */
export function linkToken(a: Pick<AlbumRow, 'id' | 'linkVersion'>): string {
  return `${a.id}.${Buffer.from(hmac('gallery-link', `${a.id}:${a.linkVersion}`), 'base64url').toString('hex').slice(0, 32)}`;
}

/** The album a link opens; null when it is off, was replaced or never existed. */
export async function albumByLink(token: string): Promise<AlbumRow | null> {
  const t = readLinkToken(token);
  const album = t && (await getAlbum(t.albumId));
  if (!album?.linkOn) return null;
  const real = Buffer.from(linkToken(album));
  const given = Buffer.from(token);
  return real.length === given.length && timingSafeEqual(real, given) ? album : null;
}

/** Off, it lets nobody in and ends the sessions it opened. On again, it is the same link. */
export async function switchLink(albumId: string, on: boolean) {
  const db = await getDb();
  await db.update(schema.albums).set({ linkOn: on, updatedAt: new Date() }).where(eq(schema.albums.id, albumId));
  await logEvent(albumId, on ? 'link_on' : 'link_off', on ? '' : 'Who came in with it was signed out');
}

/** Another link in place of this one. The code and its sessions stay. */
export async function renewLink(albumId: string) {
  const db = await getDb();
  await db
    .update(schema.albums)
    .set({ linkOn: true, linkVersion: sql`${schema.albums.linkVersion} + 1`, updatedAt: new Date() })
    .where(eq(schema.albums.id, albumId));
  await logEvent(albumId, 'link_changed', 'Who came in with the old one was signed out');
}

/* ---- create & publish -------------------------------------------------- */

export interface NewAlbumInput {
  name: string;
  /** A category id from src/lib/categories.ts or one added in the Studio. */
  eventType: string;
  eventDate: string | null;
  place: string;
  driveFolderId: string;
  /** Drive ids of the photos of the folder that don't go in the album. */
  leftOut: string[];
  coverDriveFileId: string | null;
  /** The part of it chosen to show; null = found by itself */
  coverFocus: Focus | null;
  code: string;
  guestCode: string | null;
  days: number;
  allowZip: boolean;
  reminder: boolean;
  emailLang: 'es' | 'en';
  clientEmail: string;
  /** null = the site's own colours */
  palette: Palette | null;
  header: HeaderId;
  /** null = the site's own icon */
  icon: string | null;
}

function photoRows(albumId: string, scan: FolderScan, chapterIds: Map<string, string>) {
  let sort = 0;
  const groups = [
    { chapterId: null as string | null, images: scan.looseImages },
    ...scan.chapters.map((c) => ({ chapterId: chapterIds.get(c.driveFolderId)!, images: c.images })),
  ];
  return groups.flatMap((g) =>
    g.images.map((img) => ({
      id: randomId(9),
      albumId,
      chapterId: g.chapterId,
      driveFileId: img.id,
      name: img.name,
      mime: img.mime,
      sizeBytes: img.size,
      md5: img.md5,
      takenAt: img.takenAt,
      sort: sort++,
    })),
  );
}

export async function createAlbum(input: NewAlbumInput): Promise<string> {
  const code = normalizeCode(input.code);
  await assertUsable(code);
  const guest = input.guestCode ? normalizeCode(input.guestCode) : null;
  if (guest) {
    await assertUsable(guest);
    if (guest === code) throw new CodeError('The guest code must be different from the client code.');
  }
  const whole = await (await getDrive()).scanFolder(input.driveFolderId);
  if (!whole.photoCount) throw new Error('That Drive folder has no photos yet.');
  const { scan, out } = leaveOut(whole, input.leftOut);
  if (!scan.photoCount) throw new Error('Every photo of the folder is left out. Check at least one, in Photos.');

  const db = await getDb();
  const id = randomId(9);
  const chapterIds = new Map(scan.chapters.map((c) => [c.driveFolderId, randomId(9)]));
  const rows = photoRows(id, scan, chapterIds);
  const cover = rows.find((r) => r.driveFileId === input.coverDriveFileId) ?? rows[0];

  await db.transaction(async (tx) => {
    await tx.insert(schema.albums).values({
      id,
      name: input.name.trim().slice(0, 60),
      eventType: input.eventType,
      eventDate: input.eventDate || null,
      place: input.place.trim().slice(0, 80),
      driveFolderId: input.driveFolderId,
      driveFolderName: scan.folder.name,
      coverPhotoId: cover.id,
      coverFocus: cover.driveFileId === input.coverDriveFileId ? input.coverFocus : null,
      status: 'processing',
      expiresAt: new Date(Date.now() + input.days * 864e5),
      allowZip: input.allowZip,
      reminder: input.reminder,
      emailLang: input.emailLang,
      clientEmail: input.clientEmail,
      palette: input.palette,
      header: input.header,
      icon: input.icon,
      photoCount: rows.length,
      leftOut: out,
    });
    await tx.insert(schema.accessCodes).values({ hash: codeHash(code), albumId: id, role: 'client', codeEnc: encrypt(code) });
    if (guest) await tx.insert(schema.accessCodes).values({ hash: codeHash(guest), albumId: id, role: 'guest', codeEnc: encrypt(guest) });
    if (scan.chapters.length) {
      await tx.insert(schema.chapters).values(
        scan.chapters.map((c) => ({ id: chapterIds.get(c.driveFolderId)!, albumId: id, name: c.name, sort: c.sort, driveFolderId: c.driveFolderId })),
      );
    }
    for (let i = 0; i < rows.length; i += 500) await tx.insert(schema.photos).values(rows.slice(i, i + 500));
  });
  return id;
}

/* ---- the preview job --------------------------------------------------- */

const g = globalThis as unknown as { __mgPreviews?: Map<string, boolean>; __mgResume?: boolean };

/** Albums being worked on; true = asked for again meanwhile. Global: the start of the server and the Studio load this file apart. */
const running = (g.__mgPreviews ??= new Map<string, boolean>());

/** A photo left halfway this many times (it may be what stops the server) waits for Retry or Sync in the Studio. */
const MAX_TRIES = 3;
/** Drive went quiet: give the photo up instead of waiting for ever. */
const STALL_MS = 60_000;

/** Photos with no previews, or whose original changed in Drive (md5 differs). */
const pending = or(isNull(schema.photos.previewMd5), ne(schema.photos.previewMd5, sql`coalesce(${schema.photos.md5}, '')`));

/**
 * Make the previews an album still needs. Safe to run again: it resumes where
 * it stopped. `auto` is the server picking it up by itself.
 */
export async function processAlbum(albumId: string, auto = false): Promise<void> {
  if (running.has(albumId)) {
    if (!auto) running.set(albumId, true);
    return;
  }
  running.set(albumId, false);
  try {
    await makeAlbumPreviews(albumId, auto);
    // synced or retried meanwhile: there may be more photos now
    while (running.get(albumId)) {
      running.set(albumId, false);
      await makeAlbumPreviews(albumId, false);
    }
  } finally {
    running.delete(albumId);
  }
}

async function makeAlbumPreviews(albumId: string, auto: boolean): Promise<void> {
  const db = await getDb();
  const ofAlbum = eq(schema.photos.albumId, albumId);
  if (!auto) await db.update(schema.photos).set({ previewTries: 0 }).where(and(ofAlbum, pending));
  const queue = await db
    .select()
    .from(schema.photos)
    .where(and(ofAlbum, pending, lt(schema.photos.previewTries, MAX_TRIES)))
    // the ones left halfway go last, so they never hold back the others
    .orderBy(asc(schema.photos.previewTries), asc(schema.photos.sort));

  const drive = await getDrive();
  const store = getStore();
  let failed = 0;
  // Counted, not added up: it stays right after a restart or a sync
  const showProgress = async () => {
    const [{ left }] = await db.select({ left: sql<number>`count(*)::int` }).from(schema.photos).where(and(ofAlbum, pending));
    await db
      .update(schema.albums)
      .set({ processedCount: sql`least(greatest(${schema.albums.photoCount} - ${left - failed}::int, 0), ${schema.albums.photoCount})` })
      .where(eq(schema.albums.id, albumId));
  };
  const work = async (p: PhotoRow) => {
    try {
      await db.update(schema.photos).set({ previewTries: p.previewTries + 1 }).where(eq(schema.photos.id, p.id));
      const original = await streamToBuffer(await inTime(drive.openOriginal(p.driveFileId), STALL_MS), STALL_MS);
      const pv = await makePreviews(original);
      const version = p.previewVersion + 1;
      await store.put(previewKey(albumId, p.id, 'lg', version), pv.lg, 'image/webp');
      await store.put(previewKey(albumId, p.id, 'sm', version), pv.sm, 'image/webp');
      await saveFocus(previewKey(albumId, p.id, 'sm', version), pv.focus);
      await db
        .update(schema.photos)
        .set({
          width: pv.width,
          height: pv.height,
          previewMd5: p.md5 ?? '',
          previewVersion: version,
          previewTries: 0,
          sizeBytes: p.sizeBytes || original.length,
          takenAt: p.takenAt ?? pv.takenAt,
        })
        .where(eq(schema.photos.id, p.id));
    } catch (e) {
      failed++;
      console.error(`[publish] ${albumId}/${p.name}:`, e);
    }
    await showProgress();
  };

  await showProgress();
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) await work(p);
    }),
  );
  // more was asked for meanwhile: the next round says how it ended
  if (running.get(albumId)) return;

  const [album] = await db.select().from(schema.albums).where(eq(schema.albums.id, albumId));
  if (!album) return;
  const [{ missing }] = await db.select({ missing: sql<number>`count(*)::int` }).from(schema.photos).where(and(ofAlbum, pending));
  const wasProcessing = album.status === 'processing' || album.status === 'error';
  await db
    .update(schema.albums)
    .set({
      status: album.status === 'closed' ? 'closed' : missing ? 'error' : wasProcessing ? 'live' : album.status,
      publishError: missing ? `${missing} photo(s) could not be processed. Use "Sync from Drive" to retry.` : null,
      processedCount: album.photoCount - missing,
      publishedAt: album.publishedAt ?? (missing ? null : new Date()),
      updatedAt: new Date(),
    })
    .where(eq(schema.albums.id, albumId));
  if (!missing && wasProcessing && !album.publishedAt) await logEvent(albumId, 'published', `${album.photoCount} photos, previews ready`);
}

/** Pick up every album whose previews were cut off, one at a time: a new version of the site restarts the server. */
export async function resumeAlbums(): Promise<void> {
  const db = await getDb();
  const cut = await db
    .selectDistinct({ id: schema.albums.id })
    .from(schema.albums)
    .leftJoin(schema.photos, and(eq(schema.photos.albumId, schema.albums.id), pending, lt(schema.photos.previewTries, MAX_TRIES)))
    .where(or(eq(schema.albums.status, 'processing'), and(eq(schema.albums.status, 'live'), isNotNull(schema.photos.id))));
  for (const { id } of cut) {
    if (running.has(id)) continue;
    console.log(`[publish] ${id}: picking up its previews`);
    await processAlbum(id, true).catch((e) => console.error(`[publish] ${id}:`, e));
  }
}

/** Look soon after the server starts, and every ten minutes in case the database was not there. */
export function startResuming() {
  if (g.__mgResume) return;
  g.__mgResume = true;
  let busy = false;
  const look = async () => {
    if (busy) return;
    busy = true;
    await resumeAlbums().catch((e) => console.error('[publish]', e));
    busy = false;
  };
  setTimeout(look, 10_000).unref();
  setInterval(look, 10 * 60_000).unref();
}

/** Re-read the Drive folder: add new photos, drop deleted ones, refresh edited ones. The ones left out stay out. */
export async function syncAlbum(albumId: string): Promise<{ added: number; removed: number; changed: number }> {
  const db = await getDb();
  const [album] = await db.select().from(schema.albums).where(eq(schema.albums.id, albumId));
  if (!album) throw new Error('Album not found');
  const { scan, out } = leaveOut(await (await getDrive()).scanFolder(album.driveFolderId), album.leftOut.map((p) => p.id));
  const existing = await db.select().from(schema.photos).where(eq(schema.photos.albumId, albumId));
  const chapters = await db.select().from(schema.chapters).where(eq(schema.chapters.albumId, albumId));

  const chapterIds = new Map(chapters.map((c) => [c.driveFolderId, c.id]));
  const newChapters = scan.chapters.filter((c) => !chapterIds.has(c.driveFolderId));
  for (const c of newChapters) chapterIds.set(c.driveFolderId, randomId(9));

  const byFile = new Map(existing.map((p) => [p.driveFileId, p]));
  const fresh = photoRows(albumId, scan, chapterIds);
  // keep Michael's hand-set order: known photos stay put, new ones go at the end of their chapter
  const order = syncedOrder(fresh, byFile, album.customOrder);
  for (const f of fresh) f.sort = order.get(f.driveFileId) ?? f.sort;
  const seen = new Set(fresh.map((f) => f.driveFileId));
  const added = fresh.filter((f) => !byFile.has(f.driveFileId));
  const removed = existing.filter((p) => !seen.has(p.driveFileId));
  let changed = 0;

  await db.transaction(async (tx) => {
    if (newChapters.length) {
      await tx.insert(schema.chapters).values(
        newChapters.map((c) => ({ id: chapterIds.get(c.driveFolderId)!, albumId, name: c.name, sort: c.sort, driveFolderId: c.driveFolderId })),
      );
    }
    for (const c of scan.chapters) {
      await tx.update(schema.chapters).set({ name: c.name, sort: c.sort }).where(eq(schema.chapters.id, chapterIds.get(c.driveFolderId)!));
    }
    for (const f of fresh) {
      const old = byFile.get(f.driveFileId);
      if (!old) continue;
      if (old.md5 !== f.md5) changed++;
      await tx
        .update(schema.photos)
        .set({ sort: f.sort, name: f.name, chapterId: f.chapterId, md5: f.md5, sizeBytes: f.sizeBytes, takenAt: f.takenAt ?? old.takenAt })
        .where(eq(schema.photos.id, old.id));
    }
    if (added.length) await tx.insert(schema.photos).values(added);
    if (removed.length) await tx.delete(schema.photos).where(inArray(schema.photos.id, removed.map((r) => r.id)));
    const total = fresh.length;
    const [{ left }] = await tx.select({ left: sql<number>`count(*)::int` }).from(schema.photos).where(and(eq(schema.photos.albumId, albumId), pending));
    const cover = album.coverPhotoId && !removed.some((r) => r.id === album.coverPhotoId) ? album.coverPhotoId : (existing.find((p) => seen.has(p.driveFileId))?.id ?? added[0]?.id ?? null);
    await tx
      .update(schema.albums)
      .set({
        photoCount: total,
        leftOut: out,
        processedCount: total - left,
        coverPhotoId: cover,
        coverFocus: cover === album.coverPhotoId ? album.coverFocus : null,
        driveFolderName: scan.folder.name,
        status: album.status === 'error' ? 'processing' : album.status,
        updatedAt: new Date(),
      })
      .where(eq(schema.albums.id, albumId));
  });
  await logEvent(albumId, 'synced', `${added.length} added, ${removed.length} removed, ${changed} updated`);
  return { added: added.length, removed: removed.length, changed };
}

/**
 * Photos leave a published album, with their previews and hearts. Their files
 * in Drive are not touched, and syncs don't bring them back (`bringBack` does).
 */
export async function takeOut(albumId: string, ids: string[]): Promise<number> {
  const db = await getDb();
  const gone = await db.transaction(async (tx) => {
    const [album] = await tx.select().from(schema.albums).where(eq(schema.albums.id, albumId)).for('update');
    if (!album) throw new Error('Album not found');
    const photos = await tx.select().from(schema.photos).where(eq(schema.photos.albumId, albumId)).orderBy(asc(schema.photos.sort));
    const no = new Set(ids);
    const gone = photos.filter((p) => no.has(p.id));
    const stay = photos.filter((p) => !no.has(p.id));
    if (!gone.length) return gone;
    if (!stay.length) throw new Error('Leave at least one photo in the album.');
    await tx.delete(schema.photos).where(and(eq(schema.photos.albumId, albumId), inArray(schema.photos.id, gone.map((p) => p.id))));
    const [{ left }] = await tx.select({ left: sql<number>`count(*)::int` }).from(schema.photos).where(and(eq(schema.photos.albumId, albumId), pending));
    const keepsCover = stay.some((p) => p.id === album.coverPhotoId);
    const files = new Set(gone.map((p) => p.driveFileId));
    await tx
      .update(schema.albums)
      .set({
        photoCount: stay.length,
        processedCount: stay.length - left,
        leftOut: [...album.leftOut.filter((p) => !files.has(p.id)), ...gone.map((p) => ({ id: p.driveFileId, name: p.name }))],
        coverPhotoId: keepsCover ? album.coverPhotoId : (stay.find((p) => p.previewVersion > 0) ?? stay[0]).id,
        coverFocus: keepsCover ? album.coverFocus : null,
        updatedAt: new Date(),
      })
      .where(eq(schema.albums.id, albumId));
    return gone;
  });
  if (!gone.length) return 0;
  for (const p of gone)
    for (const size of ['sm', 'lg'] as const)
      await getStore()
        .removePrefix(previewKey(albumId, p.id, size, p.previewVersion))
        .catch((e) => console.error('[take out]', e));
  await logEvent(albumId, 'taken_out', `${gone.length} photo${gone.length === 1 ? '' : 's'}: ${gone.map((p) => p.name).join(', ')}`);
  return gone.length;
}

/** Photos that were left out of the album, when it was made or later, go in after all. */
export async function bringBack(albumId: string, ids: string[]) {
  const db = await getDb();
  const album = await getAlbum(albumId);
  if (!album) throw new Error('Album not found');
  await db.update(schema.albums).set({ leftOut: album.leftOut.filter((p) => !ids.includes(p.id)) }).where(eq(schema.albums.id, albumId));
  return syncAlbum(albumId);
}

/* ---- photo order ------------------------------------------------------- */

/** Save Michael's order. `ids` is every photo in the order he wants; each keeps its chapter. */
export async function setPhotoOrder(albumId: string, ids: string[]) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const photos = await tx.select().from(schema.photos).where(eq(schema.photos.albumId, albumId));
    const chapters = await tx.select().from(schema.chapters).where(eq(schema.chapters.albumId, albumId)).orderBy(asc(schema.chapters.sort));
    const order = manualOrder(photos, ids, chapters.map((c) => c.id));
    for (const p of photos) {
      const sort = order.get(p.id);
      if (sort !== undefined && sort !== p.sort) await tx.update(schema.photos).set({ sort }).where(eq(schema.photos.id, p.id));
    }
    await tx.update(schema.albums).set({ customOrder: true, updatedAt: new Date() }).where(eq(schema.albums.id, albumId));
  });
  await logEvent(albumId, 'reordered', 'Photo order set in the Studio');
}

/** Back to the Drive order (by file name), then pick up anything new in Drive. */
export async function resetPhotoOrder(albumId: string) {
  const db = await getDb();
  await db.update(schema.albums).set({ customOrder: false }).where(eq(schema.albums.id, albumId));
  return syncAlbum(albumId);
}

/* ---- lifecycle --------------------------------------------------------- */

export async function extendAlbum(albumId: string, days: number) {
  const db = await getDb();
  const [a] = await db.select().from(schema.albums).where(eq(schema.albums.id, albumId));
  if (!a) throw new Error('Album not found');
  const reopen = a.status === 'closed' || a.expiresAt < new Date();
  const base = reopen ? Date.now() : a.expiresAt.getTime();
  const expiresAt = new Date(base + days * 864e5);
  await db
    .update(schema.albums)
    .set({ expiresAt, status: a.status === 'closed' ? 'live' : a.status, updatedAt: new Date() })
    .where(eq(schema.albums.id, albumId));
  await logEvent(albumId, reopen ? 'reopened' : 'extended', `Open until ${expiresAt.toISOString().slice(0, 10)}`);
}

export async function closeAlbum(albumId: string) {
  const db = await getDb();
  await db
    .update(schema.albums)
    .set({ status: 'closed', codeVersion: sql`${schema.albums.codeVersion} + 1`, updatedAt: new Date() })
    .where(eq(schema.albums.id, albumId));
  await logEvent(albumId, 'closed', 'Access ended by Caleb');
}

export async function deleteAlbum(albumId: string) {
  const db = await getDb();
  await db.delete(schema.albums).where(eq(schema.albums.id, albumId));
  await getStore().removePrefix(`albums/${albumId}`);
}

export async function updateAlbumDetails(
  albumId: string,
  data: { name: string; /** A category id from src/lib/categories.ts or one added in the Studio. */
  eventType: string; eventDate: string | null; place: string; coverPhotoId: string | null; coverFocus: Focus | null; allowZip: boolean; emailLang: 'es' | 'en' },
) {
  const db = await getDb();
  await db
    .update(schema.albums)
    .set({ ...data, name: data.name.trim().slice(0, 60), place: data.place.trim().slice(0, 80), updatedAt: new Date() })
    .where(eq(schema.albums.id, albumId));
}

/** Whether the client hears about it a week before it closes. */
export async function setReminder(albumId: string, on: boolean) {
  const db = await getDb();
  await db.update(schema.albums).set({ reminder: on, updatedAt: new Date() }).where(eq(schema.albums.id, albumId));
}

/** Its colours, the drawing around the name and its icon. Clients see them the next time they load it; nobody is signed out. */
export async function setAlbumLook(albumId: string, look: Pick<NewAlbumInput, 'palette' | 'header' | 'icon'>) {
  const db = await getDb();
  await db.update(schema.albums).set({ ...look, updatedAt: new Date() }).where(eq(schema.albums.id, albumId));
}

/* ---- reads ------------------------------------------------------------- */

export async function listAlbums() {
  const db = await getDb();
  const rows = await db.select().from(schema.albums).orderBy(desc(schema.albums.createdAt));
  const stats = await db
    .select({ albumId: schema.events.albumId, type: schema.events.type, n: sql<number>`count(*)::int` })
    .from(schema.events)
    .groupBy(schema.events.albumId, schema.events.type);
  const codes = await db.select().from(schema.accessCodes).where(eq(schema.accessCodes.role, 'client'));
  return rows.map((a) => {
    const s = (t: string) => stats.find((x) => x.albumId === a.id && x.type === t)?.n ?? 0;
    const c = codes.find((x) => x.albumId === a.id);
    return { ...a, code: c ? decrypt(c.codeEnc) : '', unlocks: s('unlock'), downloads: s('download') + s('zip') };
  });
}

export async function getAlbumPhotos(albumId: string) {
  const db = await getDb();
  const [chapters, photos, favs] = await Promise.all([
    db.select().from(schema.chapters).where(eq(schema.chapters.albumId, albumId)).orderBy(asc(schema.chapters.sort)),
    db.select().from(schema.photos).where(eq(schema.photos.albumId, albumId)).orderBy(asc(schema.photos.sort)),
    db.select().from(schema.favourites).where(eq(schema.favourites.albumId, albumId)).orderBy(asc(schema.favourites.createdAt)),
  ]);
  return { chapters, photos, favourites: favs.map((f) => f.photoId) };
}

export async function getAlbum(albumId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.albums).where(eq(schema.albums.id, albumId));
  return a ?? null;
}

export async function albumEvents(albumId: string, limit = 60) {
  const db = await getDb();
  return db.select().from(schema.events).where(eq(schema.events.albumId, albumId)).orderBy(desc(schema.events.createdAt)).limit(limit);
}

export async function eventCounts(albumId: string) {
  const db = await getDb();
  const rows = await db
    .select({ type: schema.events.type, n: sql<number>`count(*)::int` })
    .from(schema.events)
    .where(eq(schema.events.albumId, albumId))
    .groupBy(schema.events.type);
  return Object.fromEntries(rows.map((r) => [r.type, r.n])) as Record<string, number>;
}
