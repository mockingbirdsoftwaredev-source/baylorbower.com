// node scripts/qa/tile.mjs out.png cols width file...
import sharp from 'sharp';
const [out, cols, w, ...files] = process.argv.slice(2);
const imgs = [];
for (const f of files) { const b = await sharp(f).resize(+w).png().toBuffer({ resolveWithObject: true }); imgs.push(b); }
const H = Math.max(...imgs.map((i) => i.info.height)), C = +cols, R = Math.ceil(imgs.length / C);
await sharp({ create: { width: C * (+w + 8), height: R * (H + 8), channels: 3, background: '#222' } }).composite(imgs.map((b, i) => ({ input: b.data, left: (i % C) * (+w + 8), top: Math.floor(i / C) * (H + 8) }))).png().toFile(out);
