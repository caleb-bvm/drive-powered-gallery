import { Archivo, Imbue } from 'next/font/google';

/* The site and the Studio: a tall, narrow display serif, and Archivo with its wide cut for labels */
export const siteDisplay = Imbue({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-display',
  display: 'swap',
});

export const siteText = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-text',
  display: 'swap',
});
