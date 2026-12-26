/*
 * What both emails share: tables and inline styles, because that is all every
 * mail program understands. Pictures carry the look (art.ts); everything that
 * must be read, copied or pressed is real text on flat colours, so it still
 * reads when Gmail repaints them for its dark mode. Pure, shared with the tests.
 */
import { contrast, inkOn, mix, ORIGINAL, quiet, themeVars, visibleOn, type Palette } from '../palette.ts';
import type { Lang } from '../pricing.ts';

/** Names of the pictures inside the message. */
export const TOP = 'top@calebs-gallery';
export const END = 'end@calebs-gallery';

export interface Contact {
  phone: string;
  instagram: string;
}

export interface EmailText {
  subject: string;
  text: string;
  html: string;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** An address that only opens on this computer. */
export const isLocalUrl = (url: string) => /^https?:\/\/(localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\]|[^/:]*\.localhost)([:/]|$)/i.test(url);

/** One plain address: no lists, no names, no line breaks. */
export const isEmail = (s: string) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(s);

const SANS = 'Arial,Helvetica,sans-serif';

export interface Tone {
  /** The colour the whole message lies on. */
  body: string;
  ink: string;
  mute: string;
  line: string;
  /** The slip of his note. */
  slip: string;
  slipInk: string;
  plate: string;
  plateInk: string;
  plateMute: string;
  btn: string;
  btnInk: string;
  /** Behind the pictures, while they load or where they are turned off. */
  art: string;
  artInk: string;
}

/** Of these colours, the first that stands apart from bg, or the furthest from it. */
function apart(bg: string, colors: string[]): string {
  return colors.find((c) => contrast(c, bg) >= 3) ?? colors.reduce((a, c) => (contrast(c, bg) > contrast(a, bg) ? c : a));
}

/** A gallery: all of it on the main colour of that gallery, with its paper and its background as slips and plates. */
export function galleryTone(palette: Palette | null): Tone {
  const p = palette ?? ORIGINAL;
  const v = themeVars(p);
  const body = p.accent;
  const ink = v['--a-ink'];
  const plate = [p.ground, p.paper].find((c) => contrast(c, body) >= 1.6) ?? ink;
  const paper = apart(body, [p.paper, p.ground, ink]);
  return {
    body,
    ink,
    mute: v['--a-soft'],
    line: mix(body, ink, 0.4),
    slip: paper,
    slipInk: inkOn(paper),
    plate,
    plateInk: inkOn(plate),
    plateMute: quiet(inkOn(plate), plate, 0.15),
    btn: paper,
    btnInk: visibleOn(body, paper, 4.5),
    art: p.ground,
    artInk: v['--g-ink'],
  };
}

/** A quote: black from end to end, with the red of the site for what to press. */
export const QUOTE_TONE: Tone = {
  body: ORIGINAL.ground,
  ink: '#f1f0ec',
  mute: '#b5b2ad',
  line: '#3a3837',
  slip: '#1d1b1b',
  slipInk: '#f1f0ec',
  plate: '#1d1b1b',
  plateInk: '#f1f0ec',
  plateMute: '#b5b2ad',
  btn: ORIGINAL.accent,
  btnInk: '#ffffff',
  art: ORIGINAL.ground,
  artInk: '#f1f0ec',
};

/** Lines of a text, kept. */
export const lines = (s: string) => esc(s).replace(/\r?\n/g, '<br>');

export const para = (html: string, o: { size?: number; color?: string; gap?: number } = {}) =>
  `<p style="margin:0 0 ${o.gap ?? 20}px;font:${o.size ?? 17}px/1.55 ${SANS};${o.color ? `color:${o.color}` : ''}">${html}</p>`;

export const heading = (text: string, t: Tone) => `<h1 style="margin:0 0 14px;font:bold 27px/1.2 ${SANS};letter-spacing:-.4px;color:${t.ink}">${esc(text)}</h1>`;

/** A note he wrote for this person, on a slip of paper. */
export const slip = (note: string, t: Tone) =>
  note.trim()
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr><td bgcolor="${t.slip}" style="background:${t.slip};border-radius:12px;padding:18px 20px;font:17px/1.55 ${SANS};color:${t.slipInk}">${lines(note.trim())}</td></tr></table>`
    : '';

export const button = (href: string, label: string, t: Tone) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px"><tr><td align="center" bgcolor="${t.btn}" style="background:${t.btn};border-radius:30px"><a href="${esc(href)}" style="display:block;padding:18px 24px;font:bold 18px/1.25 ${SANS};color:${t.btnInk};text-decoration:none;border-radius:30px">${esc(label)}</a></td></tr></table>`;

/** A plate, for what is final or private. */
export const plate = (inner: string, t: Tone, align = 'left') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr><td align="${align}" bgcolor="${t.plate}" style="background:${t.plate};border-radius:14px;padding:22px 24px;font:16px/1.5 ${SANS};color:${t.plateInk}">${inner}</td></tr></table>`;

export function whatsapp(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits.length === 8 ? `503${digits}` : digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

const instagram = (handle: string) => {
  const h = handle.trim().replace(/^@/, '');
  return /^[\w.]+$/.test(h) ? `https://www.instagram.com/${h}/` : '';
};

export interface FrameInput {
  lang: Lang;
  subject: string;
  /** The line a mailbox shows beside the subject. */
  preview: string;
  /** Read in place of the picture when pictures are off. */
  topAlt: string;
  /** Where the picture leads. */
  topHref?: string;
  body: string;
  tone: Tone;
  contact: Contact;
  /** What closes it: the picture of the horizon, or only his signature on the colour of the message. */
  end?: 'horizon' | 'signature';
}

export function frame({ lang, subject, preview, topAlt, topHref, body, tone: t, contact, end = 'horizon' }: FrameInput): string {
  const img = (cid: string, alt: string) =>
    `<img src="cid:${cid}" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;background:${t.art};color:${t.artInk};font:bold 26px/1.3 ${SANS};text-align:center">`;
  const ways = [
    [whatsapp(contact.phone), 'WhatsApp'],
    [instagram(contact.instagram), 'Instagram'],
  ].filter(([href]) => href);
  const top = img(TOP, topAlt);
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><meta name="format-detection" content="telephone=no,date=no,address=no"><title>${esc(subject)}</title>
<style>:root{color-scheme:light only}body{margin:0}a{color:inherit}@media(max-width:480px){.pad{padding:28px 20px 12px!important}}</style></head>
<body style="margin:0;padding:0;background:${t.body};-webkit-text-size-adjust:100%;text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${t.body}">${esc(preview)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.body}" style="background:${t.body}"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td bgcolor="${t.art}" style="background:${t.art};font-size:0;line-height:0">${topHref ? `<a href="${esc(topHref)}" style="text-decoration:none">${top}</a>` : top}</td></tr>
<tr><td class="pad" style="padding:36px 40px 16px;font:17px/1.55 ${SANS};color:${t.ink}">
${body}
</td></tr>
${
  end === 'signature'
    ? `<tr><td align="center" style="padding:20px 20px 12px;font-size:0;line-height:0"><img src="cid:${END}" width="150" alt="Caleb" style="display:block;width:150px;height:auto;border:0;color:${t.ink};font:bold 26px/1.3 ${SANS};text-align:center"></td></tr>`
    : `<tr><td bgcolor="${t.art}" style="background:${t.art};font-size:0;line-height:0">${img(END, 'Caleb')}</td></tr>`
}
${ways.length ? `<tr><td align="center" style="padding:20px 20px 32px;font:15px/1.5 ${SANS};color:${t.mute}">${ways.map(([href, label]) => `<a href="${esc(href)}" style="color:${t.ink};text-decoration:underline">${label}</a>`).join('&nbsp;&nbsp;&nbsp;&nbsp;')}</td></tr>` : ''}
</table>
</td></tr></table>
</body></html>`;
}
