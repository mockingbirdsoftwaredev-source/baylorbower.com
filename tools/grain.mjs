// The grain tile laid over the sky. node tools/grain.mjs
import sharp from 'sharp';
const N = 128;
let a = 0x2f6e2b1;
const rnd = () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const buf = Buffer.alloc(N * N * 4);
for (let i = 0; i < N * N; i++) {
  const v = rnd() + rnd() - 1;
  buf[i * 4] = buf[i * 4 + 1] = buf[i * 4 + 2] = v > 0 ? 255 : 0;
  buf[i * 4 + 3] = Math.round(Math.abs(v) * 12);
}
const out = await sharp(buf, { raw: { width: N, height: N, channels: 4 } }).png({ palette: true, colours: 10, dither: 0, effort: 10 }).toFile('public/grain.png');
console.log('grain.png', (out.size / 1024).toFixed(1) + ' KB');
