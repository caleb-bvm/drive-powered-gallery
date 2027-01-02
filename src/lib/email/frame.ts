/*
 * What both emails share: tables and inline styles, because that is all every
 * mail program understands. Pictures carry the look (art.ts); everything that
 * must be read, copied or pressed is real text on flat colours, so it still
 * reads when Gmail repaints them for its dark mode. Pure, shared with the tests.
 */
import { lookOf, type SiteUi } from '../interface.ts';
import { rolesOf } from '../m3-scheme.ts';
import { contrast, inkOn, ORIGINAL, quiet, themeVars, visibleOn, type Palette } from '../palette.ts';
import type { Lang } from '../pricing.ts';

/** Names of the pictures inside the message. */
export const TOP = 'top@calebs-gallery';
export const HEAD = 'head@calebs-gallery';
export const END = 'end@calebs-gallery';
/** How wide the words that open the message are shown: the whole column of text. */
export const HEAD_WIDTH = 520;

export interface Contact {
  phone: string;
  instagram: string;
}

export interface EmailText {
  subject: string;
  text: string;
  html: string;
  /** The words that open it, drawn in the display face (headline, art.ts), and the colours they are drawn in. */
  title: string;
  tone: Tone;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** An address that only opens on this computer. */
export const isLocalUrl = (url: string) => /^https?:\/\/(localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\]|[^/:]*\.localhost)([:/]|$)/i.test(url);

/** One plain address: no lists, no names, no line breaks. */
export const isEmail = (s: string) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(s);

/** The face of the site where a mail program loads fonts (Apple Mail, Thunderbird); Arial in the rest, Gmail among them. */
export const SANS = "'Google Sans Flex',Arial,Helvetica,sans-serif";

/** The corners of a card and of a picture, as on the site. */
const ROUND = 28;

/** The colours of a message, each with the one of the words on it. */
export interface Tone {
  /** The colour the whole message lies on. */
  body: string;
  ink: string;
  mute: string;
  /** The card of his note. */
  slip: string;
  slipInk: string;
  /** The card of what is final or private. */
  plate: string;
  plateInk: string;
  plateMute: string;
  btn: string;
  btnInk: string;
  /** The picture that opens it, and behind it while it loads or where pictures are turned off. */
  art: string;
  artInk: string;
}

/** Of these colours, the first that stands apart from bg, or the furthest from it. */
function apart(bg: string, colors: string[]): string {
  return colors.find((c) => contrast(c, bg) >= 3) ?? colors.reduce((a, c) => (contrast(c, bg) > contrast(a, bg) ? c : a));
}

/** A gallery: all of it on the main colour of that gallery, with its paper and its background as cards. */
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

/** A quote: dark from end to end, in the palette of the site. */
export function quoteTone(ui?: SiteUi): Tone {
  const c = rolesOf(lookOf(ui), true);
  return {
    body: c.surface,
    ink: c['on-surface'],
    mute: c['on-surface-variant'],
    slip: c['surface-container-high'],
    slipInk: c['on-surface'],
    plate: c['surface-container-high'],
    plateInk: c['on-surface'],
    plateMute: c['on-surface-variant'],
    btn: c.primary,
    btnInk: c['on-primary'],
    art: c['primary-container'],
    artInk: c['on-primary-container'],
  };
}

/** Lines of a text, kept. */
export const lines = (s: string) => esc(s).replace(/\r?\n/g, '<br>');

export const para = (html: string, o: { size?: number; color?: string; gap?: number } = {}) =>
  `<p style="margin:0 0 ${o.gap ?? 20}px;font:${o.size ?? 17}px/1.55 ${SANS};${o.color ? `color:${o.color}` : ''}">${html}</p>`;

/** The words that open the message: a picture in the face of the site, and the same words as text where pictures are off. */
export const heading = (text: string, t: Tone) =>
  `<h1 style="margin:0 0 10px;font:bold 27px/1.2 ${SANS};color:${t.ink}"><img src="cid:${HEAD}" width="${HEAD_WIDTH}" alt="${esc(text)}" style="display:block;width:100%;max-width:${HEAD_WIDTH}px;height:auto;border:0;font:bold 27px/1.2 ${SANS};color:${t.ink}"></h1>`;

/** A card with its words. */
const card = (inner: string, bg: string, ink: string, o: { align?: string; pad: string; size: number }) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border-collapse:separate"><tr><td align="${o.align ?? 'left'}" bgcolor="${bg}" style="background-color:${bg};border-radius:${ROUND}px;padding:${o.pad};font:${o.size}px/1.55 ${SANS};color:${ink}">${inner}</td></tr></table>`;

/** A note he wrote for this person. */
export const slip = (note: string, t: Tone) => (note.trim() ? card(lines(note.trim()), t.slip, t.slipInk, { pad: '20px 24px', size: 17 }) : '');

/** What is final or private. */
export const plate = (inner: string, t: Tone, align = 'left') => card(inner, t.plate, t.plateInk, { align, pad: '24px', size: 16 });

export const button = (href: string, label: string, t: Tone) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;border-collapse:separate"><tr><td align="center" bgcolor="${t.btn}" style="background:${t.btn};border-radius:100px"><a href="${esc(href)}" style="display:block;padding:20px 24px;font:bold 18px/1.25 ${SANS};color:${t.btnInk};text-decoration:none;border-radius:100px">${esc(label)}</a></td></tr></table>`;

export function whatsapp(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits.length === 8 ? `503${digits}` : digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** What a client sends from the WhatsApp link of an email or of the PDF. No emoji: wa.me breaks them. */
export const CHAT = {
  es: {
    gallery: '¡Hola, Caleb! Te escribo por mi galería.',
    quote: (n: string) => `¡Hola, Caleb! Te escribo por la cotización ${n}.`,
  },
  en: {
    gallery: 'Hi Caleb! I’m writing about my gallery.',
    quote: (n: string) => `Hi Caleb! I’m writing about quote ${n}.`,
  },
};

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
  /** The message ready in the WhatsApp link. */
  chat: string;
  /** The address of the site, for its font. */
  siteUrl: string;
}

export function frame({ lang, subject, preview, topAlt, topHref, body, tone: t, contact, chat, siteUrl }: FrameInput): string {
  const site = isLocalUrl(siteUrl) ? '' : siteUrl;
  const img = (cid: string, alt: string) =>
    `<img src="cid:${cid}" width="576" alt="${esc(alt)}" style="display:block;width:100%;max-width:576px;height:auto;border:0;border-radius:${ROUND}px;background:${t.art};color:${t.artInk};font:bold 26px/1.3 ${SANS};text-align:center">`;
  const ways = [
    [whatsapp(contact.phone, chat), 'WhatsApp'],
    [instagram(contact.instagram), 'Instagram'],
  ].filter(([href]) => href);
  const top = img(TOP, topAlt);
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><meta name="format-detection" content="telephone=no,date=no,address=no"><title>${esc(subject)}</title>
<style>:root{color-scheme:light only}body{margin:0}a{color:inherit}@media(max-width:480px){.pad{padding:28px 24px 12px!important}}</style>${
    // on its own, so a mail program that drops it keeps the rest; Outlook would fall to Times
    site
      ? `
<!--[if !mso]><!--><style>${[400, 700].map((w) => `@font-face{font-family:'Google Sans Flex';font-weight:${w};src:url(${esc(site)}/fonts/flex-${w}.ttf) format('truetype')}`).join('')}</style><!--<![endif]-->`
      : ''
  }</head>
<body bgcolor="${t.body}" style="margin:0;padding:0;background-color:${t.body};-webkit-text-size-adjust:100%;text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${t.body}">${esc(preview)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.body}" style="background-color:${t.body}"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td style="padding:12px 12px 0;font-size:0;line-height:0">${topHref ? `<a href="${esc(topHref)}" style="text-decoration:none">${top}</a>` : top}</td></tr>
<tr><td class="pad" style="padding:36px 40px 16px;font:17px/1.55 ${SANS};color:${t.ink}">
${body}
</td></tr>
<tr><td align="center" style="padding:20px 20px 12px;font-size:0;line-height:0"><img src="cid:${END}" width="150" alt="Caleb" style="display:block;width:150px;height:auto;border:0;color:${t.ink};font:bold 26px/1.3 ${SANS};text-align:center"></td></tr>
${ways.length ? `<tr><td align="center" style="padding:16px 20px 36px;font:15px/1.5 ${SANS}">${ways.map(([href, label]) => `<a href="${esc(href)}" style="display:inline-block;margin:4px;padding:12px 24px;border-radius:100px;background:${t.slip};color:${t.slipInk};font-weight:bold;text-decoration:none">${label}</a>`).join(' ')}</td></tr>` : ''}
</table>
</td></tr></table>
</body></html>`;
}
