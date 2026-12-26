/*
 * The email that hands a private gallery over: its cover and its name, the
 * code, the way in and until when, in the colours of that gallery.
 */
import type { Palette } from '../palette.ts';
import { formatDate, type Lang } from '../pricing.ts';
import { button, esc, frame, heading, isLocalUrl, para, plate, slip, toneOf, type Contact, type EmailText } from './frame.ts';

export interface Delivery {
  lang: Lang;
  name: string;
  /** YYYY-MM-DD */
  eventDate: string | null;
  place: string;
  photoCount: number;
  code: string;
  /** The last day it is open, YYYY-MM-DD. */
  until: string;
  allowZip: boolean;
  note: string;
  palette: Palette | null;
}

const TEXT = {
  es: {
    subject: (n: string) => `Tus fotografías están listas · ${n}`,
    title: 'Tus fotografías están listas',
    intro: (n: number, date: string, place: string) => `¡Hola! Tu galería privada te espera con ${n === 1 ? 'una fotografía' : `${n} fotografías`}${date ? ` del ${date}` : ''}${place ? `, en ${place}` : ''}.`,
    code: 'Tu código de acceso',
    open: 'Abrir mi galería',
    how: (at: string) => `Si el botón no abre, entra a ${at} y escribe tu código.`,
    does: 'En tu galería puedes',
    fav: 'Marcar tus favoritas con el corazón.',
    zip: 'Descargar los originales en resolución completa, uno por uno o todos juntos.',
    one: 'Descargar los originales en resolución completa.',
    until: (d: string) => `Tu galería estará abierta hasta el ${d}. Descarga tus fotografías antes de esa fecha.`,
    reply: 'Si necesitas algo, responde a este correo.',
  },
  en: {
    subject: (n: string) => `Your photographs are ready · ${n}`,
    title: 'Your photographs are ready',
    intro: (n: number, date: string, place: string) => `Hi! Your private gallery is waiting with ${n === 1 ? 'one photograph' : `${n} photographs`}${date ? ` from ${date}` : ''}${place ? `, in ${place}` : ''}.`,
    code: 'Your access code',
    open: 'Open my gallery',
    how: (at: string) => `If the button doesn’t open, go to ${at} and type your code.`,
    does: 'In your gallery you can',
    fav: 'Mark your favourites with the heart.',
    zip: 'Download the originals in full resolution, one by one or all together.',
    one: 'Download the originals in full resolution.',
    until: (d: string) => `Your gallery stays open until ${d}. Download your photographs before then.`,
    reply: 'If you need anything, reply to this email.',
  },
};

export function deliveryEmail(d: Delivery, siteUrl: string, contact: Contact): EmailText {
  const t = TEXT[d.lang];
  const tone = toneOf(d.palette);
  const door = isLocalUrl(siteUrl) ? '' : `${siteUrl}${d.lang === 'en' ? '/en/access' : '/acceso'}`;
  // what follows # is never sent to a server, so the code stays out of its logs
  const url = door && `${door}#${d.code}`;
  const at = door.replace(/^https?:\/\//, '');
  const subject = t.subject(d.name);
  const intro = t.intro(d.photoCount, d.eventDate ? formatDate(d.eventDate, d.lang) : '', d.place.trim());
  const can = [t.fav, d.allowZip ? t.zip : t.one];
  const until = t.until(formatDate(d.until, d.lang));

  const body = [
    heading(t.title, tone),
    para(esc(intro), { gap: 24 }),
    slip(d.note, tone),
    plate(
      `<span style="font-size:15px;color:${tone.plateMute}">${t.code}</span><br><span style="display:inline-block;padding-top:6px;font-size:38px;line-height:1.15;font-weight:bold;letter-spacing:7px;margin-right:-7px;color:${tone.plateInk}">${esc(d.code)}</span>`,
      tone,
      'center',
    ),
    url && button(url, t.open, tone),
    door && para(esc(t.how(at)), { size: 14, color: tone.mute, gap: 30 }),
    para(`<b>${t.does}</b>`, { gap: 8 }),
    `<ul style="margin:0 0 24px;padding:0 0 0 20px">${can.map((c) => `<li style="margin:0 0 6px;font:17px/1.5 Arial,Helvetica,sans-serif">${c}</li>`).join('')}</ul>`,
    para(esc(until)),
    para(t.reply, { gap: 24 }),
  ]
    .filter(Boolean)
    .join('\n');

  const text = [
    `${t.title}: ${d.name}`,
    '',
    intro,
    ...(d.note.trim() ? ['', d.note.trim()] : []),
    '',
    `${t.code}: ${d.code}`,
    ...(url ? [`${t.open}: ${url}`] : []),
    '',
    `${t.does}:`,
    ...can.map((c) => `- ${c}`),
    '',
    until,
    '',
    t.reply,
    '',
    'Caleb',
  ].join('\n');

  return { subject, text, html: frame({ lang: d.lang, subject, preview: until, topAlt: d.name, topHref: url || undefined, body, tone, contact }) };
}
