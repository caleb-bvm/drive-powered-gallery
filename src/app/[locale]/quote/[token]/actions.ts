'use server';

import { revalidatePath } from 'next/cache';
import { acceptByToken } from '@/lib/quotes';
import { clientIp } from '@/lib/request';
import { isBlocked, recordAttempt } from '@/lib/ratelimit';

/** The client accepts their quote from the private link. */
export async function acceptQuote(token: string): Promise<'accepted' | 'expired' | 'missing' | 'blocked'> {
  const ip = await clientIp();
  const key = `quote:${ip}`;
  if (await isBlocked(key, key)) return 'blocked';
  const r = await acceptByToken(String(token));
  // Only wrong tokens count towards the limit
  await recordAttempt(key, key, r !== 'missing');
  if (r === 'accepted') revalidatePath('/studio/quotes', 'layout');
  return r;
}
