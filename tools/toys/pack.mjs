// Trim, size and compress the rendered toys into public/toys. node tools/toys/pack.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const src = 'art/toys', out = 'public/toys';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const H = { post: 420, can: 360, fork: 640, peg: 240, box: 440, ring: 180, pole: 620, bird: 320, house: 200, bead: 140, cow: 330, barb: 72 };
let total = 0;
for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.png'))) {
  const name = f.replace('.png', '');
  const key = Object.keys(H).find((k) => name.startsWith(k));
  let img = sharp(path.join(src, f)).resize({ height: H[key] || 320, withoutEnlargement: true });
  if (name === 'pole') {
    // no ground under it, so it fades out instead of being cut off
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < info.height; y++) {
      const t = Math.min(1, Math.max(0, (y / info.height - 0.42) / 0.5));
      const k = 1 - t * t * (3 - 2 * t);
      for (let x = 0; x < info.width; x++) data[(y * info.width + x) * 4 + 3] *= k;
    }
    img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
  }
  const buf = await img.webp({ quality: 84, alphaQuality: 88, effort: 6 }).toBuffer();
  fs.writeFileSync(path.join(out, name + '.webp'), buf);
  total += buf.length;
}
console.log((total / 1024).toFixed(0) + ' KB total');
