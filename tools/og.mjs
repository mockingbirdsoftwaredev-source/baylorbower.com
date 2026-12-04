// Share image, shot from the real page. node tools/og.mjs  (run after a build, then build again)
import sharp from 'sharp';
import { serve, edge } from '../scripts/qa/shot.mjs';

const { srv, port } = await serve();
const e = await edge({ gpu: true });
const page = await e.browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 2 });
await page.evaluateOnNewDocument(() => {
  const s = document.createElement('style');
  s.textContent = `
    .bar,.lead,.snd{display:none!important}
    .hero{min-height:0!important;height:690px!important;padding:26px 0 166px!important}
    .hero .name{min-height:330px!important}
    .tag{font-size:40px!important}
    .hero .copy{padding:0 78px!important}
    #jack button{display:none}
  `;
  document.addEventListener('DOMContentLoaded', () => document.head.append(s));
});
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.bringToFront();
await new Promise((r) => setTimeout(r, 6400));
const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });
await sharp(png).resize(1200, 630).jpeg({ quality: 88, mozjpeg: true }).toFile('public/og.jpg');
console.log('og.jpg written');
await e.close();
srv.close();
process.exit(0);
