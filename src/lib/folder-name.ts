/*
 * What a Drive folder already says about its event. The library names them
 * like "2026-11-14 Ana y Diego, boda", so a new album can start filled in.
 */
import type { Category } from '@/lib/categories';

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Words of everyday names that aren't the name of a category. */
const ALIASES: [RegExp, string][] = [
  [/\b(xv|quince|quinceanera|15 anos)\b/, 'xv'],
  [/\b(boda|casamiento|wedding)\b/, 'wedding'],
  [/\b(retratos?|portraits?)\b/, 'portrait'],
  [/\b(bautismo|bautizo)\b/, 'baptism'],
  [/\b(cumple|cumpleanos)\b/, 'birthday'],
  [/\b(familia|familiar)\b/, 'family'],
  [/\b(pareja|parejas)\b/, 'couple'],
  [/\b(comunion)\b/, 'first-communion'],
  [/\b(graduacion|grado)\b/, 'graduation'],
];

function categoryIn(text: string, categories: Category[]): string | undefined {
  const t = ` ${plain(text)} `;
  // the longest name first: "Boda civil" before "Boda"
  const names = categories.flatMap((c) => [c.es, c.en].filter(Boolean).map((n) => ({ id: c.id, name: plain(n) }))).filter((n) => n.name);
  names.sort((a, b) => b.name.length - a.name.length);
  const hit = names.find((n) => t.includes(` ${n.name} `))?.id ?? ALIASES.find(([re]) => re.test(t))?.[1];
  return hit && categories.some((c) => c.id === hit) ? hit : undefined;
}

const real = (y: string, m: string, d: string) => {
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const at = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(iso) ? iso : undefined;
};

export function readFolderName(folder: string, categories: Category[]): { name?: string; date?: string; eventType?: string } {
  let rest = folder.trim();
  let date: string | undefined;
  const ymd = rest.match(/(?<!\d)((?:19|20)\d{2})[-_. ](\d{1,2})[-_. ](\d{1,2})(?!\d)/);
  const dmy = ymd ? null : rest.match(/(?<!\d)(\d{1,2})[-_. ](\d{1,2})[-_. ]((?:19|20)\d{2})(?!\d)/);
  const found = ymd ?? dmy;
  if (found) {
    date = ymd ? real(ymd[1], ymd[2], ymd[3]) : real(dmy![3], dmy![2], dmy![1]);
    if (date) rest = rest.replace(found[0], ' ');
  }
  const eventType = categoryIn(rest, categories);
  // "Ana y Diego, boda": what follows the comma is the kind of event, not part of the names
  const comma = rest.lastIndexOf(',');
  if (comma > 0 && categoryIn(rest.slice(comma + 1), categories)) rest = rest.slice(0, comma);
  const name = rest.replace(/_/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–,.]+|[\s\-–,.]+$/g, '').slice(0, 60);
  return { ...(name && { name }), ...(date && { date }), ...(eventType && { eventType }) };
}
