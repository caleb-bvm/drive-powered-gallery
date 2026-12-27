/*
 * The recycled paper without its colour, for galleries with colours of their own:
 * only what is darker or lighter than the sheet, as black or white of some
 * transparency, to lie over any colour. Run again if the paper changes.
 *   node scripts/paper-grain.mjs
 */
import sharp from 'sharp';

for (const name of ['paper', 'paper-clean']) {
  const { data, info } = await sharp(`public/textures/${name}.webp`).greyscale().raw().toBuffer({ resolveWithObject: true });
  const step = info.channels;
  let sum = 0;
  for (let i = 0; i < data.length; i += step) sum += data[i];
  const mean = sum / (data.length / step);
  const out = Buffer.alloc((data.length / step) * 4);
  for (let i = 0, o = 0; i < data.length; i += step, o += 4) {
    const d = data[i] - mean;
    const v = d > 0 ? 255 : 0;
    out[o] = out[o + 1] = out[o + 2] = v;
    // fibres lighter than the sheet stay faint, or they would shout on a dark colour
    out[o + 3] = Math.round(d > 0 ? d * 1.6 : (255 * -d) / mean);
  }
  const to = `public/textures/${name}-grain.avif`;
  const r = await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).avif({ quality: 30, effort: 7 }).toFile(to);
  console.log(to, Math.round(r.size / 1024), 'KB, sheet', mean.toFixed(1));
}

/* The film grain at half strength, for light backgrounds, where the same grain is seen much more. */
{
  const { data, info } = await sharp('public/textures/film.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * 0.45);
  const to = 'public/textures/film-light.avif';
  const r = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).avif({ quality: 60, effort: 7 }).toFile(to);
  console.log(to, Math.round(r.size / 1024), 'KB');
}
