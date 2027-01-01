import { Google_Sans_Flex } from 'next/font/google';

/* One family whose weight, width and roundness all vary. Apart from src/app/fonts.ts, so the original interface never loads it. */
export const siteFlex = Google_Sans_Flex({
  subsets: ['latin'],
  axes: ['wdth', 'ROND'],
  variable: '--font-flex',
  display: 'swap',
});
