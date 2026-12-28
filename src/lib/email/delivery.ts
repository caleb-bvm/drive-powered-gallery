/*
 * The email that hands a private gallery over: its cover and its name, the
 * way in, the code and until when, on the main colour of that gallery.
 */
import type { Palette } from '../palette.ts';
import { accessUrl } from '../gallery-link.ts';
import { formatDate, type Lang } from '../pricing.ts';
import { button, esc, frame, heading, isLocalUrl, para, plate, slip, galleryTone, type Contact, type EmailText } from './frame.ts';

export interface Delivery {
  lang: Lang;
  name: string;
  /** YYYY-MM-DD */
  eventDate: string | null;
  place: string;
  photoCount: number;
  code: string;
  /** The token of the link that needs no code; null when it is off. */
  link: string | null;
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
    chat: (url: string, code: string, d: string) => `¡Hola! Tus fotografías están listas. Abre tu galería aquí:\n${url}\n\nTu código, por si lo necesitas: ${code}\nEstará abierta hasta el ${d}.`,
    how: (at: string) => `Si el botón no abre, entra a ${at} y escribe tu código.`,
    does: 'En tu galería puedes',
    fav: 'Marcar tus favoritas con el corazón.',
    zip: 'Descargar los originales en resolución completa, uno por uno o todos juntos.',
    one: 'Descargar los originales en resolución completa.',
    until: (d: string) => `Tu galería estará abierta hasta el ${d}. Descarga tus fotografías antes de esa fecha.`,
    reply: 'Si necesitas algo, responde a este correo.',
    soon: {
      subject: (n: string, d: string) => `Tu galería cierra el ${d} · ${n}`,
      title: 'Tu galería cierra pronto',
      intro: (d: string) => `¡Hola! Tu galería privada estará abierta hasta el ${d}. Descarga tus fotografías antes de esa fecha.`,
      done: 'Si ya las descargaste, no tienes que hacer nada.',
      more: 'Si necesitas más tiempo, responde a este correo.',
    },
  },
  en: {
    subject: (n: string) => `Your photographs are ready · ${n}`,
    title: 'Your photographs are ready',
    intro: (n: number, date: string, place: string) => `Hi! Your private gallery is waiting with ${n === 1 ? 'one photograph' : `${n} photographs`}${date ? ` from ${date}` : ''}${place ? `, in ${place}` : ''}.`,
    code: 'Your access code',
    open: 'Open my gallery',
    chat: (url: string, code: string, d: string) => `Hi! Your photographs are ready. Open your gallery here:\n${url}\n\nYour code, in case you need it: ${code}\nIt stays open until ${d}.`,
    how: (at: string) => `If the button doesn’t open, go to ${at} and type your code.`,
    does: 'In your gallery you can',
    fav: 'Mark your favourites with the heart.',
    zip: 'Download the originals in full resolution, one by one or all together.',
    one: 'Download the originals in full resolution.',
    until: (d: string) => `Your gallery stays open until ${d}. Download your photographs before then.`,
    reply: 'If you need anything, reply to this email.',
    soon: {
      subject: (n: string, d: string) => `Your gallery closes on ${d} · ${n}`,
      title: 'Your gallery closes soon',
      intro: (d: string) => `Hi! Your private gallery stays open until ${d}. Download your photographs before then.`,
      done: 'If you already have them, there is nothing to do.',
      more: 'If you need more time, reply to this email.',
    },
  },
};

/** The same in a few lines, for a chat. */
export function deliveryChat(d: Pick<Delivery, 'lang' | 'code' | 'link' | 'until'>, siteUrl: string): string {
  return TEXT[d.lang].chat(accessUrl(siteUrl, d.lang, d.link ?? d.code), d.code, formatDate(d.until, d.lang));
}

/** The parts both emails of a gallery share: its code and the way in. */
function wayIn(d: Pick<Delivery, 'lang' | 'code' | 'link' | 'palette'>, siteUrl: string) {
  const t = TEXT[d.lang];
  const tone = galleryTone(d.palette);
  const door = isLocalUrl(siteUrl) ? '' : accessUrl(siteUrl, d.lang);
  // the link opens the gallery by itself; without it, the code goes written in the boxes
  const url = door && accessUrl(siteUrl, d.lang, d.link ?? d.code);
  const at = door.replace(/^https?:\/\//, '');
  const html = [
    url && button(url, t.open, tone),
    plate(
      `<span style="font-size:15px;color:${tone.plateMute}">${t.code}</span><br><span style="display:inline-block;padding-top:6px;font-size:38px;line-height:1.15;font-weight:bold;letter-spacing:7px;margin-right:-7px;color:${tone.plateInk}">${esc(d.code)}</span>`,
      tone,
      'center',
    ),
    door && para(esc(t.how(at)), { size: 14, color: tone.mute, gap: 30 }),
  ];
  const text = [...(url ? [`${t.open}: ${url}`] : []), `${t.code}: ${d.code}`];
  return { tone, url, html, text };
}

export function deliveryEmail(d: Delivery, siteUrl: string, contact: Contact): EmailText {
  const t = TEXT[d.lang];
  const way = wayIn(d, siteUrl);
  const { tone, url } = way;
  const subject = t.subject(d.name);
  const intro = t.intro(d.photoCount, d.eventDate ? formatDate(d.eventDate, d.lang) : '', d.place.trim());
  const can = [t.fav, d.allowZip ? t.zip : t.one];
  const until = t.until(formatDate(d.until, d.lang));

  const body = [
    heading(t.title, tone),
    para(esc(intro), { gap: 24 }),
    slip(d.note, tone),
    ...way.html,
    para(`<b>${t.does}</b>`, { gap: 8 }),
    `<ul style="margin:0 0 24px;padding:0 0 0 20px">${can.map((c) => `<li style="margin:0 0 6px;font:17px/1.5 Arial,Helvetica,sans-serif;color:${tone.ink}">${c}</li>`).join('')}</ul>`,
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
    ...way.text,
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

/** A week before a gallery closes: short, with the same way in. */
export function reminderEmail(d: Delivery, siteUrl: string, contact: Contact): EmailText {
  const t = TEXT[d.lang].soon;
  const { tone, url, html, text } = wayIn(d, siteUrl);
  const day = formatDate(d.until, d.lang);
  const subject = t.subject(d.name, day);
  const intro = t.intro(day);
  const body = [heading(t.title, tone), para(esc(intro), { gap: 24 }), ...html, para(t.done), para(t.more, { gap: 24 })].filter(Boolean).join('\n');
  return {
    subject,
    text: [`${t.title}: ${d.name}`, '', intro, '', ...text, '', t.done, t.more, '', 'Caleb'].join('\n'),
    html: frame({ lang: d.lang, subject, preview: intro, topAlt: d.name, topHref: url || undefined, body, tone, contact }),
  };
}
