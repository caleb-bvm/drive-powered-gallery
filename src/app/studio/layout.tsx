import type { Metadata, Viewport } from 'next';
import { siteDisplay, siteText } from '@/app/fonts';
import { getAdmin } from '@/lib/admin';
import { StudioMenu } from '@/components/studio/StudioMenu';
import { logout } from './actions';
import '../tokens.css';
import '../name-marks.css';
import './studio.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'Studio', template: "%s · Caleb's Gallery Studio" },
  robots: { index: false, follow: false },
  icons: { icon: '/brand/icon.png', apple: '/brand/apple-icon.png' },
};

export const viewport: Viewport = { themeColor: '#0c0b0b', viewportFit: 'cover' };

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  return (
    <html lang="en" className={`${siteDisplay.variable} ${siteText.variable}`}>
      <body>
        {admin ? (
          <>
            <StudioMenu email={admin.email} logout={logout} />
            <div className="desk">{children}</div>
          </>
        ) : (
          children
        )}
        {/* the curved glass of the public site, flatter, so it takes no room from the work */}
        <svg className={admin ? 'glass' : 'glass whole'} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M-1-1H101V101H-1ZM.7 4Q.6 1.9 1.9 1.5Q50-.2 98.1 1.5Q99.4 1.9 99.3 4Q100.1 50 99.3 96Q99.4 98.1 98.1 98.5Q50 100.2 1.9 98.5Q.6 98.1 .7 96Q-.1 50 .7 4Z"
          />
        </svg>
      </body>
    </html>
  );
}
