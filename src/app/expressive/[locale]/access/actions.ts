'use server';

import { openLink, unlock, type UnlockResult } from '@/app/[locale]/access/actions';
import { dress, type Dress } from '@/components/m3/access/dress';

/*
 * The code and the link are checked by the actions of the original interface. These
 * only add, once a gallery is open, its colours and a few more of its photos.
 */

export type OpenResult = Exclude<UnlockResult, { status: 'ok' }> | (Extract<UnlockResult, { status: 'ok' }> & { dress: Dress });

async function dressed(r: UnlockResult): Promise<OpenResult> {
  return r.status === 'ok' ? { ...r, dress: await dress(r.reveal.id) } : r;
}

export async function unlockDressed(code: string): Promise<OpenResult> {
  return dressed(await unlock(code));
}

export async function openLinkDressed(token: string): Promise<OpenResult> {
  return dressed(await openLink(token));
}
