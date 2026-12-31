import { clearAdmin } from '@/lib/admin';
import { siteUrl } from '@/lib/settings';

export async function POST() {
  await clearAdmin();
  return Response.redirect(`${await siteUrl()}/studio/login`, 303);
}
