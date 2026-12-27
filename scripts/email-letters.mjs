/*
 * The site's two faces as outlines, for the pictures of the emails: mail
 * programs don't load fonts and the server has none (src/lib/email/lettering.ts).
 * Run again only to change the faces. It needs `npm i --no-save fontkit` and
 * the two variable fonts, latin subset, from Google Fonts:
 *   node scripts/email-letters.mjs Imbue.woff2 Archivo.woff2
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const fontkit = createRequire(`${process.env.FONTKIT_FROM ?? process.cwd()}/`)('fontkit');
const [imbue, archivo] = process.argv.slice(2);

const chars = [];
for (let c = 0x20; c <= 0x17e; c++) if (c < 0x7f || c > 0xa0) chars.push(c);
chars.push(0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026);

function face(file, axes) {
  const font = fontkit.openSync(file).getVariation(axes);
  const k = 1000 / font.unitsPerEm;
  const n = (v) => Math.round(v * k);
  const glyphs = {};
  const kern = {};
  const list = chars.filter((c) => font.hasGlyphForCodePoint(c));
  const wide = {};
  for (const c of list) {
    const g = font.glyphForCodePoint(c);
    wide[c] = g.advanceWidth;
    const d = g.path.commands
      .map(({ command, args }) => ({ moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' })[command] + args.map((v, i) => (i % 2 ? -n(v) : n(v))).join(' '))
      .join('');
    glyphs[String.fromCharCode(c)] = [n(g.advanceWidth), d];
  }
  for (const a of list) {
    for (const b of list) {
      const { positions } = font.layout(String.fromCharCode(a, b), { liga: false, clig: false });
      if (positions.length !== 2) continue;
      const by = n(positions[0].xAdvance - wide[a]);
      if (Math.abs(by) >= 4) (kern[String.fromCharCode(a)] ??= {})[String.fromCharCode(b)] = by;
    }
  }
  return { glyphs, kern };
}

const out = { display: face(imbue, { wght: 400, opsz: 42 }), wide: face(archivo, { wght: 500, wdth: 125 }) };
fs.writeFileSync('src/lib/email/letters.json', JSON.stringify(out));
