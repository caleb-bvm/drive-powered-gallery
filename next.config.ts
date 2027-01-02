import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { oldAddresses } from './src/lib/old-addresses';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const config: NextConfig = {
  // Self-contained server bundle for the Docker image
  output: 'standalone',
  outputFileTracingIncludes: { '/**': ['./drizzle/**/*', './public/fonts/flex-*.ttf'] },
  serverExternalPackages: ['sharp', '@electric-sql/pglite', 'pdfkit'],
  // `next dev` prints the arguments of every action: passwords typed in the Studio must not reach the terminal
  logging: { serverFunctions: false },
  images: {
    localPatterns: [{ pathname: '/sample/**' }, { pathname: '/photos/**' }, { pathname: '/brand/**' }, { pathname: '/api/media/**' }],
    formats: ['image/avif', 'image/webp'],
    // Same steps as the sizes encoded for Studio uploads (src/lib/site-images.ts)
    deviceSizes: [640, 960, 1280, 1920, 2560, 3200],
    qualities: [75, 80, 82],
  },
  experimental: {
    serverActions: { bodySizeLimit: '64mb' },
  },
  async redirects() {
    return oldAddresses;
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      // the emails load them from another origin
      { source: '/fonts/:path*', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] },
    ];
  },
};

export default withNextIntl(config);
