import type { Metadata, Viewport } from 'next';
import { siteFlex } from '@/app/fonts';
import { RailFlag } from '@/components/m3/Rail';
import { Ripple } from '@/components/m3/Ripple';
import { SnackHost } from '@/components/m3/Snack';
import { AskHost } from '@/components/studio/Ask';
import { StudioShell } from '@/components/studio/StudioShell';
import { getAdmin } from '@/lib/admin';
import { getContent } from '@/lib/content';
import { siteSchemeCss, themeColors } from '@/lib/m3-scheme';
import { logout } from './actions';
import '@/components/m3/shapes.css';
import '@/components/m3/tokens.css';
import '@/components/m3/components.css';
import '@/components/m3/shell.css';
import '@/components/studio/studio.css';
import '@/components/studio/pick.css';
import '@/components/studio/photos.css';
import '@/components/studio/albums.css';
import '@/components/studio/choose.css';
import '@/components/studio/editor.css';
import '@/components/studio/sales.css';
import '@/components/studio/office.css';
import '@/components/studio/motion.css';

/*
 * The Studio: Caleb's own side of the site, in the same Material 3 Expressive
 * interface and the same palette as the public one. Its rules are in DESIGN.md.
 */

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'Studio', template: "%s · Caleb's Gallery Studio" },
  robots: { index: false, follow: false },
  icons: { icon: '/brand/icon.png', apple: '/brand/apple-icon.png' },
};

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: themeColors((await getContent()).ui), viewportFit: 'cover' };
}

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const [admin, content] = await Promise.all([getAdmin(), getContent()]);
  return (
    <html lang="en" className={siteFlex.variable} suppressHydrationWarning>
      <body className="studio">
        <RailFlag locale="studio" />
        <style dangerouslySetInnerHTML={{ __html: siteSchemeCss(content.ui) }} />
        <SnackHost>
          <AskHost>
            {admin && <StudioShell email={admin.email} logout={logout} />}
            {children}
          </AskHost>
        </SnackHost>
        <Ripple />
      </body>
    </html>
  );
}
