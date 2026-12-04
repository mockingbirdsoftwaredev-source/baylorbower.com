// Contact sheet of rendered toys on a paper colour. node tools/toys/sheet.mjs out.png [#hex] [names...]
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const dir = 'art/toys';
const [out = 'spike/out/sheet.png', bg = '#6f9a3d', ...names] = process.argv.slice(2);
let files = fs.readdirSync(dir).filter((f) => f.endsWith('.png') && (!names.length || names.some((n) => f.includes(n))));
const cw = 460, ch = 380, cols = Math.min(3, files.length), rows = Math.ceil(files.length / cols);
const comp = [];
for (let i = 0; i < files.length; i++) {
  const b = await sharp(path.join(dir, files[i])).resize(cw - 20, ch - 20, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  comp.push({ input: b, left: (i % cols) * cw + 10, top: Math.floor(i / cols) * ch + 10 });
}
await sharp({ create: { width: cols * cw, height: rows * ch, channels: 3, background: bg } }).composite(comp).png().toFile(out);
console.log(files.join(' '));
