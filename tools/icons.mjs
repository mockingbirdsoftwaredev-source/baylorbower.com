// Render the favicon and touch icons from the same shader the page uses. node tools/icons.mjs
import { createServer } from 'vite';
import sharp from 'sharp';
import fs from 'node:fs';
import { edge } from '../scripts/qa/shot.mjs';
const GROUND = '#b5755f';
const vite = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await vite.listen();
const base = vite.resolvedUrls.local[0];
const e = await edge({ gpu: true });
const page = await e.browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('page:', m.text()));
await page.goto(base + 'tools/icons.html');
await page.waitForFunction('window.ok');
const jack = async (px) => sharp(Buffer.from(await page.evaluate((g) => window.render(1024, -0.17, g, 0), GROUND), 'base64')).resize(px).png().toBuffer();
const shade = async (j, px, blur, k) => {
  const a = await sharp(j).extractChannel(3).blur(blur).linear(k, 0).raw().toBuffer();
  const rgba = Buffer.alloc(px * px * 4);
  for (let i = 0; i < px * px; i++) {
    rgba[i * 4] = 30;
    rgba[i * 4 + 1] = 12;
    rgba[i * 4 + 2] = 14;
    rgba[i * 4 + 3] = a[i];
  }
  return sharp(rgba, { raw: { width: px, height: px, channels: 4 } }).png().toBuffer();
};
const plate = (s, r) => Buffer.from(`<svg width="${s}" height="${s}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a086"/><stop offset="1" stop-color="#8c5f5d"/></linearGradient></defs><rect width="${s}" height="${s}" rx="${r}" fill="url(#g)"/></svg>`);
const big = await jack(440);
const icon512 = await sharp(plate(512, 0)).composite([{ input: await shade(big, 440, 16, 0.5), left: 58, top: 66 }, { input: big, left: 30, top: 30 }]).png().toBuffer();
await sharp(icon512).resize(180).png().toFile('public/apple-touch-icon.png');
await sharp(icon512).toFile('public/icon-512.png');
const tight = await jack(560);
const fav = await sharp(plate(512, 104)).composite([{ input: await sharp(tight).extract({ left: 24, top: 24, width: 512, height: 512 }).png().toBuffer(), left: 0, top: 0 }]).png().toBuffer();
await sharp(fav).resize(32).png().toFile('public/favicon-32.png');
const small = await sharp(fav).resize(96).png().toBuffer();
fs.writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><image width="96" height="96" href="data:image/png;base64,${small.toString('base64')}"/></svg>`);
console.log('icons done');
await e.close();
await vite.close();
process.exit(0);
