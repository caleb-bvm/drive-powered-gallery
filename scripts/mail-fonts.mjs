/*
 * Google Sans Flex, the face of the site, for where it can't vary or can't be
 * loaded: fixed cuts for the PDF of a quote and for the mail programs that load
 * fonts (public/fonts), and its outlines for the words drawn in the pictures of
 * the emails (src/lib/email/letters.json). Run again only to change the face:
 *   npm run build
 *   node scripts/mail-fonts.mjs .next/static/media/<the latin file of Google Sans Flex>.woff2
 * fontkit comes with pdfkit.
 */
import fs from 'node:fs';
import * as fontkit from 'fontkit';

const source = fontkit.openSync(process.argv[2]);
const EM = source.unitsPerEm;
const chars = source.characterSet.filter((c) => c >= 0x20 && c !== 0xa0 && c !== 0xad && c < 0xfe00);

/** What one cut has: every letter with its contours, and how much closer or further two of them go. */
function cut(axes) {
  const font = source.getVariation(axes);
  const glyphs = new Map();
  for (const c of chars) {
    const g = font.glyphForCodePoint(c);
    glyphs.set(c, { width: Math.round(g.advanceWidth), commands: g.path.commands });
  }
  const kern = [];
  for (const a of chars)
    for (const b of chars) {
      if (a === 0x20 && b === 0x20) continue;
      const { positions } = font.layout(String.fromCodePoint(a, b), { liga: false, clig: false });
      if (positions.length !== 2) continue;
      const by = Math.round(positions[0].xAdvance - glyphs.get(a).width);
      if (Math.abs(by) >= EM * 0.004) kern.push([a, b, by]);
    }
  return { glyphs, kern };
}

/* ---- outlines for the pictures ------------------------------------------- */

const LETTER = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' };

function outlines({ glyphs, kern }) {
  const n = (v) => Math.round((v * 1000) / EM);
  const out = { glyphs: {}, kern: {} };
  for (const [c, g] of glyphs) out.glyphs[String.fromCodePoint(c)] = [n(g.width), g.commands.map(({ command, args }) => LETTER[command] + args.map((v, i) => (i % 2 ? -n(v) : n(v))).join(' ')).join('')];
  for (const [a, b, by] of kern) (out.kern[String.fromCodePoint(a)] ??= {})[String.fromCodePoint(b)] = n(by);
  return out;
}

/* ---- a font file of one cut ------------------------------------------------ */

const be = (size) => (...v) => {
  const b = Buffer.alloc(v.length * size);
  v.forEach((x, i) => (size === 2 ? b.writeUInt16BE(x & 0xffff, i * 2) : b.writeUInt32BE(x >>> 0, i * 4)));
  return b;
};
const u16 = be(2);
const u32 = be(4);
const pad = (b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);

/** The contours as TrueType keeps them: points on and off the line. */
function contoursOf(commands) {
  const all = [];
  let now;
  for (const { command, args } of commands) {
    const p = args.map(Math.round);
    if (command === 'moveTo') all.push((now = [[p[0], p[1], 1]]));
    else if (command === 'lineTo') now.push([p[0], p[1], 1]);
    else if (command === 'quadraticCurveTo') now.push([p[0], p[1], 0], [p[2], p[3], 1]);
    else if (command !== 'closePath') throw new Error(`The face has curves of another kind: ${command}`);
  }
  for (const c of all) {
    const [first, last] = [c[0], c.at(-1)];
    if (c.length > 1 && last[2] && first[0] === last[0] && first[1] === last[1]) c.pop();
  }
  return all.filter((c) => c.length > 2);
}

function glyf(commands) {
  const contours = contoursOf(commands);
  const points = contours.flat();
  if (!points.length) return { data: Buffer.alloc(0), points: 0, contours: 0, box: null };
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  let end = -1;
  const ends = contours.map((c) => (end += c.length));
  // the contours of a letter may lie over each other, which the first flag says
  const flags = Buffer.from(points.map((p, i) => p[2] | (i ? 0 : 0x40)));
  const steps = (v) => u16(...v.map((x, i) => x - (i ? v[i - 1] : 0)));
  return { data: pad(Buffer.concat([u16(contours.length, ...box, ...ends, 0), flags, steps(xs), steps(ys)])), points: points.length, contours: contours.length, box };
}

function cmap(codes) {
  // one segment for each run of letters that follow each other
  const runs = [];
  codes.forEach((c, i) => (i && c === codes[i - 1] + 1 ? (runs.at(-1)[1] = c) : runs.push([c, c, i + 1])));
  runs.push([0xffff, 0xffff, 0]);
  const n = runs.length;
  const pow = Math.floor(Math.log2(n));
  const body = [n * 2, 2 * 2 ** pow, pow, 2 * n - 2 * 2 ** pow, ...runs.map((r) => r[1]), 0, ...runs.map((r) => r[0]), ...runs.map((r) => (r[0] === 0xffff ? 1 : r[2] - r[0])), ...runs.map(() => 0)];
  return Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, 6 + body.length * 2, 0, ...body)]);
}

function ttf({ glyphs, kern }, { weight, style }) {
  const codes = [...glyphs.keys()].sort((a, b) => a - b);
  const at = new Map(codes.map((c, i) => [c, i + 1]));
  // the first one is for what the face can't draw: nothing
  const list = [{ width: Math.round(EM / 2), ...glyf([]) }, ...codes.map((c) => ({ width: glyphs.get(c).width, ...glyf(glyphs.get(c).commands) }))];
  let to = 0;
  const loca = u32(...list.map((g) => ((to += g.data.length), to - g.data.length)), to);
  const boxes = list.filter((g) => g.box).map((g) => g.box);
  const box = [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...boxes.map((b) => b[i])));
  const [up, down] = [source.ascent, source.descent];
  const pairs = kern.map(([a, b, by]) => [at.get(a), at.get(b), by]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const pow = Math.floor(Math.log2(pairs.length));
  const family = `Google Sans Flex${weight === 700 || weight === 400 ? '' : ` ${style}`}`;
  const names = [[0, source.name.records.copyright.en], [1, family], [2, weight === 700 ? 'Bold' : 'Regular'], [3, `Google Sans Flex ${style}, fixed`], [4, `Google Sans Flex ${style}`], [5, 'Version 1.000'], [6, `GoogleSansFlex-${style}`], [13, 'This Font Software is licensed under the SIL Open Font License, Version 1.1.'], [14, source.name.records.licenseURL.en]].map(([id, s]) => [id, Buffer.from(s, 'utf16le').swap16()]);
  let off = 0;
  const tables = {
    'OS/2': Buffer.concat([u16(4, Math.round(list.reduce((a, g) => a + g.width, 0) / list.length), weight, 5, 0, EM * 0.65, EM * 0.6, 0, EM * 0.075, EM * 0.65, EM * 0.6, 0, EM * 0.35, EM * 0.05, EM * 0.3, 0), Buffer.alloc(10), u32(1, 0, 0, 0), Buffer.from('GOOG'), u16(weight === 700 ? 0x20 : 0x40, codes[0], Math.min(0xffff, codes.at(-1)), up, down, 0, Math.max(up, box[3]), Math.max(-down, -box[1])), u32(1, 0), u16(source.xHeight, source.capHeight, 0, 0x20, 2)]),
    cmap: cmap(codes),
    glyf: Buffer.concat(list.map((g) => g.data)),
    head: Buffer.concat([u32(0x10000, 0x10000, 0, 0x5f0f3cf5), u16(3, EM), Buffer.alloc(16), u16(...box, weight === 700 ? 1 : 0, 8, 2, 1, 0)]),
    hhea: Buffer.concat([u32(0x10000), u16(up, down, 0, Math.max(...list.map((g) => g.width)), box[0], 0, box[2], 1, 0, 0, 0, 0, 0, 0, 0, list.length)]),
    hmtx: u16(...list.flatMap((g) => [g.width, g.box?.[0] ?? 0])),
    kern: u16(0, 1, 0, 14 + pairs.length * 6, 1, pairs.length, 6 * 2 ** pow, pow, 6 * pairs.length - 6 * 2 ** pow, ...pairs.flat()),
    loca,
    maxp: Buffer.concat([u32(0x10000), u16(list.length, Math.max(...list.map((g) => g.points)), Math.max(...list.map((g) => g.contours)), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)]),
    name: Buffer.concat([u16(0, names.length, 6 + names.length * 12), ...names.map(([id, b]) => ((off += b.length), u16(3, 1, 0x409, id, b.length, off - b.length))), ...names.map(([, b]) => b)]),
    post: Buffer.concat([u32(0x30000, 0), u16(-EM * 0.1, EM * 0.05), u32(0, 0, 0, 0, 0)]),
  };
  const sum = (b) => {
    let s = 0;
    const p = pad(b);
    for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0;
    return s;
  };
  const tags = Object.keys(tables).sort();
  const p2 = Math.floor(Math.log2(tags.length));
  let where = 12 + tags.length * 16;
  const dir = [u32(0x10000), u16(tags.length, 16 * 2 ** p2, p2, tags.length * 16 - 16 * 2 ** p2)];
  for (const t of tags) {
    dir.push(Buffer.from(t.padEnd(4)), u32(sum(tables[t]), where, tables[t].length));
    where += pad(tables[t]).length;
  }
  const file = Buffer.concat([...dir, ...tags.map((t) => pad(tables[t]))]);
  const head = 12 + tags.length * 16 + tags.slice(0, tags.indexOf('head')).reduce((a, t) => a + pad(tables[t]).length, 0);
  file.writeUInt32BE((0xb1b0afba - sum(file)) >>> 0, head + 8);
  return file;
}

const text = cut({ wght: 400, wdth: 100, ROND: 60 });
const bold = cut({ wght: 700, wdth: 104, ROND: 60 });
const display = cut({ wght: 750, wdth: 112, ROND: 100 });
fs.writeFileSync('public/fonts/flex-400.ttf', ttf(text, { weight: 400, style: 'Regular' }));
fs.writeFileSync('public/fonts/flex-700.ttf', ttf(bold, { weight: 700, style: 'Bold' }));
fs.writeFileSync('public/fonts/flex-display.ttf', ttf(display, { weight: 800, style: 'Display' }));
fs.writeFileSync('src/lib/email/letters.json', JSON.stringify({ display: outlines(display), bold: outlines(bold) }));
