'use server';

import { redirect } from '@/i18n/navigation';
import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';
import { endSession } from '@/lib/session';

/** "Salir": forget this gallery in this browser and go back to the home page. */
export async function leaveGallery(form: FormData) {
  const raw = String(form.get('locale') ?? '');
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  await endSession(String(form.get('gallery') ?? ''));
  redirect({ href: '/', locale });
}
