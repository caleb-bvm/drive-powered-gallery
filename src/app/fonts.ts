import { Archivo, Castoro } from 'next/font/google';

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
