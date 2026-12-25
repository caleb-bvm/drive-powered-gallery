import type { Metadata, Viewport } from 'next';
import { display, text } from '@/app/fonts';
import { getAdmin } from '@/lib/admin';
import { StudioRail } from '@/components/studio/StudioRail';
import { logout } from './actions';
import '../tokens.css';
import '../name-marks.css';
import './studio.css';
import './sales.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'Studio', template: "%s · Caleb's Gallery Studio" },
  robots: { index: false, follow: false },
  icons: { icon: '/brand/icon.png', apple: '/brand/apple-icon.png' },
};

export const viewport: Viewport = { themeColor: '#0a0a0a', viewportFit: 'cover' };

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>
        {admin && (
          <>
            <header className="top gut">
              <a className="brand" href="/studio">
                <b>Caleb&apos;s Gallery</b>
                <span>Studio</span>
              </a>
              <div className="topacts">
                <a className="pill sm" href="/" target="_blank" rel="noopener">
                  View site
                </a>
                <form action={logout}>
                  <button className="pill sm" type="submit" title={admin.email}>
                    Sign out
                  </button>
                </form>
              </div>
            </header>
            <StudioRail />
          </>
        )}
        {children}
      </body>
    </html>
  );
}
