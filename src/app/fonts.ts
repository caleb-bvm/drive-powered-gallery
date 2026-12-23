import { Archivo, Castoro, Imbue } from 'next/font/google';

/* The Studio */
export const display = Castoro({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

export const text = Archivo({
  subsets: ['latin'],
  variable: '--font-text',
  display: 'swap',
});

/* The public site: a tall, narrow display serif, and Archivo with its wide cut for labels */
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
