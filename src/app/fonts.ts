import { Google_Sans_Flex } from 'next/font/google';

/* One family whose weight, width and roundness all vary: every word of the site and the Studio. */
export const siteFlex = Google_Sans_Flex({
  subsets: ['latin'],
  axes: ['wdth', 'ROND'],
  variable: '--font-flex',
  display: 'swap',
});
