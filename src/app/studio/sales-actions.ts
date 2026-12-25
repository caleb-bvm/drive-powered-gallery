'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { CatalogError, deleteNote, deleteService, moveService, saveCosts, saveNote, saveService, saveTravel, type ServiceInput } from '@/lib/catalog';
import { env } from '@/lib/env';
import { MailError, sendMail } from '@/lib/mail';
import { isEmail, quoteEmail } from '@/lib/quote-email';
import { QuoteError, deleteQuote, getQuote, markSent, saveQuote, setStatus, type QuoteInput } from '@/lib/quotes';
import { isExpired, type CostSettings } from '@/lib/pricing';
import type { TravelSettings } from '@/lib/travel';
import type { QuoteStatus, Service, ValueNote } from '@/lib/sales-types';

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => {
  if (e instanceof CatalogError || e instanceof QuoteError || e instanceof MailError) return { ok: false, error: e.message };
  console.error('[studio]', e);
  return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' };
};

const refreshCatalog = () => {
  revalidatePath('/studio/services', 'layout');
  revalidatePath('/', 'layout');
};

/* ---- cost basis --------------------------------------------------------- */

export async function updateCosts(input: Partial<CostSettings>): Promise<Result<{ costs: CostSettings }>> {
  try {
    await requireAdmin();
    const costs = await saveCosts(input);
    refreshCatalog();
    return { ok: true, costs };
  } catch (e) {
    return fail(e);
  }
}

export async function updateTravel(input: TravelSettings): Promise<Result<{ travel: TravelSettings }>> {
  try {
    await requireAdmin();
    const travel = await saveTravel(input);
    refreshCatalog();
    return { ok: true, travel };
  } catch (e) {
    return fail(e);
  }
}

/* ---- services ----------------------------------------------------------- */

export async function storeService(input: ServiceInput): Promise<Result<{ service: Service }>> {
  try {
    await requireAdmin();
    const service = await saveService(input);
    refreshCatalog();
    return { ok: true, service };
  } catch (e) {
    return fail(e);
  }
}

export async function removeService(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await deleteService(id);
    refreshCatalog();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function reorderService(id: string, dir: -1 | 1): Promise<Result> {
  try {
    await requireAdmin();
    await moveService(id, dir === -1 ? -1 : 1);
    refreshCatalog();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---- "why" notes -------------------------------------------------------- */

export async function storeNote(input: { id?: string; titleEs: string; titleEn: string; textEs: string; textEn: string }): Promise<Result<{ note: ValueNote }>> {
  try {
    await requireAdmin();
    const note = await saveNote(input);
    refreshCatalog();
    return { ok: true, note };
  } catch (e) {
    return fail(e);
  }
}

export async function removeNote(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await deleteNote(id);
    refreshCatalog();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---- quotes ------------------------------------------------------------- */

export async function storeQuote(input: QuoteInput): Promise<Result<{ id: string; version: number }>> {
  try {
    await requireAdmin();
    const r = await saveQuote(input);
    revalidatePath('/studio/quotes', 'layout');
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}

export async function quoteSent(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await markSent(id);
    revalidatePath('/studio/quotes', 'layout');
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Email the saved quote to its client from Caleb's mailbox, then mark it sent. */
export async function emailQuote(id: string): Promise<Result<{ to: string }>> {
  try {
    await requireAdmin();
    const q = await getQuote(id);
    if (!q) throw new QuoteError('That quote no longer exists.');
    const to = q.client?.email.trim() ?? '';
    if (!isEmail(to)) throw new QuoteError('Check the client’s email and save the quote.');
    if (q.status !== 'accepted' && isExpired(q.validUntil)) throw new QuoteError('This quote has expired. Move “Valid until” forward and save it first.');
    await sendMail({ to, ...quoteEmail(q, env.siteUrl) });
    await markSent(id);
    revalidatePath('/studio/quotes', 'layout');
    return { ok: true, to };
  } catch (e) {
    return fail(e);
  }
}

export async function quoteStatus(id: string, status: QuoteStatus): Promise<Result> {
  try {
    await requireAdmin();
    await setStatus(id, status);
    revalidatePath('/studio/quotes', 'layout');
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeQuote(id: string): Promise<Result> {
  try {
    await requireAdmin();
    await deleteQuote(id);
    revalidatePath('/studio/quotes', 'layout');
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
