'use server';

import sharp from 'sharp';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin, authMethods, passwordMatches, setAdmin, clearAdmin } from '@/lib/admin';
import { getDrive, type FolderHit, type FolderListing } from '@/lib/drive';
import {
  bringBack,
  closeAlbum,
  codeOwner,
  createAlbum,
  deleteAlbum,
  extendAlbum,
  getAlbum,
  logEvent,
  processAlbum,
  renewLink,
  resetPhotoOrder,
  setAlbumLook,
  setReminder,
  setCode,
  setPhotoOrder,
  switchLink,
  syncAlbum,
  takeOut,
  updateAlbumDetails,
  CodeError,
} from '@/lib/albums';
import { addCategory, CategoryError, deleteCategory, renameCategory, validCategory } from '@/lib/categories-db';
import type { Category } from '@/lib/categories';
import { createPalette, deletePalette, editPalette, PaletteError } from '@/lib/palettes-db';
import { cleanHeader, cleanIcon } from '@/lib/gallery-look';
import { cleanPalette, paletteToStore, type NamedPalette, type Palette } from '@/lib/palette';
import { checkCodeLocally, normalizeCode } from '@/lib/codes';
import { saveContent } from '@/lib/content';
import { settledPortfolio } from '@/lib/portfolio';
import { keepDraft } from '@/lib/site-draft';
import { slugify, type Focus, type Img, type SiteContent } from '@/lib/content-types';
import { randomId } from '@/lib/crypto';
import { sitePhotoFromDrive, storeSitePhoto } from '@/lib/site-photos';
import { findFocus } from '@/lib/focus';
import { cleanFocus } from '@/lib/site-images';
import { isEmail } from '@/lib/email/frame';
import { env } from '@/lib/env';
import { clientIp } from '@/lib/request';
import { isBlocked, recordAttempt } from '@/lib/ratelimit';

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => {
  if (e instanceof CodeError || e instanceof CategoryError || e instanceof PaletteError) return { ok: false, error: e.message };
  console.error('[studio]', e);
  return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' };
};

/* ---- sign-in ----------------------------------------------------------- */

export async function passwordLogin(_: unknown, form: FormData): Promise<{ error: string } | undefined> {
  if (!authMethods().password) return { error: 'Password sign-in is off.' };
  // Same throttle as access codes, kept per IP: 5 wrong tries in 15 minutes
  const ip = await clientIp();
  const key = `studio:${ip}`;
  if (await isBlocked(key, key)) return { error: 'Too many tries. Wait 15 minutes and try again.' };
  await new Promise((r) => setTimeout(r, 400));
  const ok = passwordMatches(String(form.get('password') ?? ''));
  await recordAttempt(key, key, ok);
  if (!ok) return { error: 'Wrong password.' };
  await setAdmin(env.adminEmails[0] ?? 'admin', 'password');
  redirect('/studio');
}

export async function devLogin() {
  if (!authMethods().dev) return;
  await setAdmin('dev@localhost', 'dev');
  redirect('/studio');
}

export async function logout() {
  await clearAdmin();
  redirect('/studio/login');
}

/* ---- codes ------------------------------------------------------------- */

export async function checkCode(raw: string, albumId?: string) {
  await requireAdmin();
  const code = normalizeCode(raw);
  const local = checkCodeLocally(code);
  if (local.state === 'empty' || local.state === 'short') return local;
  const owner = await codeOwner(code);
  if (owner && owner.albumId !== albumId) return { state: 'taken' as const, owner: owner.albumName };
  if (owner && owner.albumId === albumId) return { state: 'same' as const };
  return local;
}

/* ---- Drive ------------------------------------------------------------- */

export async function browseFolder(id?: string): Promise<Result<{ listing: FolderListing }>> {
  try {
    await requireAdmin();
    return { ok: true, listing: await getDrive().listFolder(id) };
  } catch (e) {
    return fail(e);
  }
}

export async function searchFolders(text: string): Promise<Result<{ hits: FolderHit[] }>> {
  try {
    await requireAdmin();
    return { ok: true, hits: await getDrive().searchFolders(text.slice(0, 80)) };
  } catch (e) {
    return fail(e);
  }
}

export async function scanFolder(id: string): Promise<
  Result<{ name: string; photoCount: number; totalBytes: number; chapters: { name: string; count: number }[]; candidates: { id: string; name: string; chapter: string; size: number; ratio?: number }[] }>
> {
  try {
    await requireAdmin();
    const s = await getDrive().scanFolder(id);
    const all = [
      ...s.looseImages.map((i) => ({ id: i.id, name: i.name, chapter: '', size: i.size, ratio: i.ratio })),
      ...s.chapters.flatMap((c) => c.images.map((i) => ({ id: i.id, name: i.name, chapter: c.name, size: i.size, ratio: i.ratio }))),
    ];
    return {
      ok: true,
      name: s.folder.name,
      photoCount: s.photoCount,
      totalBytes: s.totalBytes,
      chapters: s.chapters.map((c) => ({ name: c.name, count: c.images.length })),
      // Every photo, to choose which ones go in and which one is the cover
      candidates: all,
    };
  } catch (e) {
    return fail(e);
  }
}

/** The shape of a photo of Drive and the part of it that would show by itself, to frame a cover before its album exists. */
export async function lookAtCover(id: string): Promise<Result<{ ratio: number; focus: Focus }>> {
  try {
    await requireAdmin();
    const photo = await getDrive().thumbnail(id);
    if (!photo) return { ok: false, error: 'Drive has no preview of that photo yet.' };
    const { autoOrient } = await sharp(photo).metadata();
    return { ok: true, ratio: autoOrient.width / autoOrient.height, focus: await findFocus(photo) };
  } catch (e) {
    return fail(e);
  }
}

/* ---- albums ------------------------------------------------------------ */

const isIds = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.length <= 20000 && ids.every((x) => typeof x === 'string');
const BAD_COLOURS = 'One of the colours is not complete. Write it as # and six letters or numbers.';

export interface PublishInput {
  name: string;
  eventType: string;
  eventDate: string;
  place: string;
  driveFolderId: string;
  /** Photos of the folder that don't go in the album. */
  leftOut: string[];
  coverDriveFileId: string | null;
  coverFocus: Focus | null;
  code: string;
  guestCode: string | null;
  days: number;
  allowZip: boolean;
  reminder: boolean;
  emailLang: string;
  clientEmail: string;
  palette: Palette;
  header: string;
  icon: string | null;
}

export async function publishAlbum(input: PublishInput): Promise<Result<{ id: string }>> {
  try {
    await requireAdmin();
    if (!input.name.trim()) return { ok: false, error: 'Write the names for the reveal.' };
    const palette = cleanPalette(input.palette);
    if (!palette) return { ok: false, error: BAD_COLOURS };
    if (!isIds(input.leftOut)) return { ok: false, error: 'The choice of photos could not be read.' };
    const days = [30, 60, 90, 180].includes(input.days) ? input.days : 90;
    const id = await createAlbum({
      name: input.name,
      eventType: await validCategory(input.eventType),
      eventDate: /^\d{4}-\d{2}-\d{2}$/.test(input.eventDate) ? input.eventDate : null,
      place: input.place,
      driveFolderId: input.driveFolderId,
      leftOut: input.leftOut,
      coverDriveFileId: input.coverDriveFileId,
      coverFocus: cleanFocus(input.coverFocus),
      code: input.code,
      guestCode: input.guestCode || null,
      days,
      allowZip: input.allowZip,
      reminder: input.reminder,
      emailLang: input.emailLang === 'en' ? 'en' : 'es',
      clientEmail: isEmail(input.clientEmail.trim()) ? input.clientEmail.trim() : '',
      palette: paletteToStore(palette),
      header: cleanHeader(input.header),
      icon: cleanIcon(input.icon),
    });
    after(() => processAlbum(id));
    revalidatePath('/studio');
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function albumProgress(id: string) {
  await requireAdmin();
  const a = await getAlbum(id);
  if (!a) return null;
  return { status: a.status, processed: a.processedCount, total: a.photoCount, error: a.publishError };
}

export async function extend(id: string, days = 30): Promise<Result> {
  try {
    await requireAdmin();
    await extendAlbum(id, days);
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function close(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await closeAlbum(id);
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function changeCode(id: string, role: 'client' | 'guest', code: string | null): Promise<Result> {
  try {
    await requireAdmin();
    if (role === 'client' && !code) return { ok: false, error: 'The client code cannot be empty.' };
    await setCode(id, role, code);
    await logEvent(id, 'code_changed', role === 'guest' ? (code ? 'Guest code set' : 'Guest code removed') : 'New client code; old sessions signed out');
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** The link that opens it without the code: on, off, or another one in its place. */
export async function changeLink(id: string, to: 'on' | 'off' | 'new'): Promise<Result> {
  try {
    await requireAdmin();
    if (to === 'new') await renewLink(id);
    else await switchLink(id, to === 'on');
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function sync(id: string): Promise<Result<{ added: number; removed: number; changed: number }>> {
  try {
    await requireAdmin();
    const r = await syncAlbum(id);
    after(() => processAlbum(id));
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}

/** Photos of a published album that the client stops seeing. */
export async function takeOutPhotos(id: string, ids: string[]): Promise<Result<{ removed: number }>> {
  try {
    await requireAdmin();
    if (!isIds(ids)) return { ok: false, error: 'The choice of photos could not be read.' };
    const removed = await takeOut(id, ids);
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true, removed };
  } catch (e) {
    return fail(e);
  }
}

/** Photos that were left out of the album go in. */
export async function addLeftOut(id: string, ids: string[]): Promise<Result<{ added: number }>> {
  try {
    await requireAdmin();
    if (!isIds(ids)) return { ok: false, error: 'The choice of photos could not be read.' };
    const { added } = await bringBack(id, ids);
    after(() => processAlbum(id));
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true, added };
  } catch (e) {
    return fail(e);
  }
}

export async function saveOrder(id: string, ids: string[]): Promise<Result> {
  try {
    await requireAdmin();
    if (!isIds(ids)) return { ok: false, error: 'That order could not be read.' };
    await setPhotoOrder(id, ids);
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function resetOrder(id: string): Promise<Result<{ added: number; removed: number; changed: number }>> {
  try {
    await requireAdmin();
    const r = await resetPhotoOrder(id);
    after(() => processAlbum(id));
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}

export async function retryProcessing(id: string): Promise<Result> {
  await requireAdmin();
  after(() => processAlbum(id));
  return { ok: true };
}

export async function saveDetails(
  id: string,
  d: Pick<PublishInput, 'palette' | 'header' | 'icon'> & { name: string; eventType: string; eventDate: string; place: string; coverPhotoId: string | null; coverFocus: Focus | null; allowZip: boolean; emailLang: string },
): Promise<Result> {
  try {
    await requireAdmin();
    if (!d.name.trim()) return { ok: false, error: 'Names cannot be empty.' };
    const palette = cleanPalette(d.palette);
    if (!palette) return { ok: false, error: BAD_COLOURS };
    await updateAlbumDetails(id, {
      name: d.name,
      eventType: await validCategory(d.eventType),
      eventDate: /^\d{4}-\d{2}-\d{2}$/.test(d.eventDate) ? d.eventDate : null,
      place: d.place,
      coverPhotoId: d.coverPhotoId,
      coverFocus: d.coverPhotoId ? cleanFocus(d.coverFocus) : null,
      allowZip: d.allowZip,
      emailLang: d.emailLang === 'en' ? 'en' : 'es',
    });
    await setAlbumLook(id, { palette: paletteToStore(palette), header: cleanHeader(d.header), icon: cleanIcon(d.icon) });
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function switchReminder(id: string, on: boolean): Promise<Result> {
  try {
    await requireAdmin();
    await setReminder(id, on === true);
    revalidatePath(`/studio/albums/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeAlbum(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await deleteAlbum(id);
    revalidatePath('/studio');
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---- look: colours, animation of the name, icon ----------------------------------------------------------- */

/** Keep colours to use them again: a new entry, or an existing one with its name and colours changed. */
export async function keepPalette(name: string, colors: Palette, id?: string): Promise<Result<{ palette: NamedPalette }>> {
  try {
    await requireAdmin();
    const palette = cleanPalette(colors);
    if (!palette) return { ok: false, error: BAD_COLOURS };
    return { ok: true, palette: id ? await editPalette(id, name, palette) : await createPalette(name, palette) };
  } catch (e) {
    return fail(e);
  }
}

export async function removePalette(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await deletePalette(id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---- categories -------------------------------------------------------- */

const revalidateCategories = () => {
  revalidatePath('/studio', 'layout');
  revalidatePath('/', 'layout');
};

export async function createCategory(es: string, en: string): Promise<Result<{ category: Category }>> {
  try {
    await requireAdmin();
    const category = await addCategory(es, en);
    revalidateCategories();
    return { ok: true, category };
  } catch (e) {
    return fail(e);
  }
}

export async function updateCategory(id: string, es: string, en: string): Promise<Result> {
  try {
    await requireAdmin();
    await renameCategory(id, es, en);
    revalidateCategories();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeCategory(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await deleteCategory(id);
    revalidateCategories();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---- main page --------------------------------------------------------- */

/** Series pages: every piece with photos gets a unique address, from its title when left empty. */
function addressSeries(content: SiteContent) {
  const used = new Set<string>();
  for (const piece of content.work?.pieces ?? []) {
    if (!piece.photos?.length) {
      delete piece.slug;
      continue;
    }
    const base = slugify(piece.slug || piece.title.en || piece.title.es) || 'serie';
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    piece.slug = slug;
  }
}

/** Hands what is being edited to the preview. Nothing is published. */
export async function draftSite(content: SiteContent): Promise<Result> {
  try {
    await requireAdmin();
    if (!content?.hero?.slides?.length) return { ok: false, error: 'Keep at least one slide.' };
    addressSeries(content);
    content.portfolio = settledPortfolio(content, content.portfolio);
    keepDraft(content);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function saveSite(content: SiteContent): Promise<Result<{ content: SiteContent }>> {
  try {
    await requireAdmin();
    if (!content?.hero?.slides?.length) return { ok: false, error: 'Keep at least one slide.' };
    addressSeries(content);
    content.portfolio = settledPortfolio(content, content.portfolio);
    await saveContent(content);
    revalidatePath('/', 'layout');
    return { ok: true, content };
  } catch (e) {
    return fail(e);
  }
}

/** The portrait: the one photo of the site that comes from the device and not from Drive. */
export async function uploadImage(form: FormData): Promise<Result<{ img: Img }>> {
  try {
    await requireAdmin();
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) return { ok: false, error: 'Choose an image.' };
    if (file.size > 60 * 1024 ** 2) return { ok: false, error: 'That file is over 60 MB.' };
    return { ok: true, img: await storeSitePhoto(Buffer.from(await file.arrayBuffer()), randomId(9)) };
  } catch (e) {
    return fail(e);
  }
}

/** A photo of the library on Drive, copied for the public site. */
export async function copyDrivePhoto(fileId: string): Promise<Result<{ img: Img }>> {
  try {
    await requireAdmin();
    if (typeof fileId !== 'string' || !fileId) return { ok: false, error: 'Choose a photo.' };
    return { ok: true, img: await sitePhotoFromDrive(fileId) };
  } catch (e) {
    return fail(e);
  }
}
