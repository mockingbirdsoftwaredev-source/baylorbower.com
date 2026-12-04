/**
 * Render the toys to transparent PNGs on the local GPU.
 *   node tools/toys/render.mjs [name ...] [--spp 300] [--out art/toys]
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import sharp from 'sharp';
import { edge } from '../../scripts/qa/shot.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const spp = +opt('spp', 300);
const out = path.resolve(opt('out', 'art/toys'));
const names = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'));
fs.mkdirSync(out, { recursive: true });

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'));
const srv = http
  .createServer((q, r) => {
    const f = path.join(here, decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'x');
    if (q.url === '/') {
      r.writeHead(200, { 'content-type': 'text/html' });
      return r.end('<!doctype html><body>toys</body>');
    }
    if (!fs.existsSync(f)) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
    r.end(fs.readFileSync(f));
  })
  .listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}/`;

const e = await edge({ gpu: true });
const page = await e.browser.newPage();
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log('  page:', m.text().slice(0, 1800)));
page.on('pageerror', (er) => console.log('  pageerror:', er.message.slice(0, 3000)));
await page.goto(base);
const jobs = await page.evaluate(async () => (await import('/scenes.js')).JOBS);
for (const j of jobs) {
  if (names.length && !names.some((n) => j.name.includes(n))) continue;
  const t0 = Date.now();
  try {
    const b64 = await page.evaluate(
      async (j, spp) => {
        const { SCENES } = await import('/scenes.js');
        const { renderToy } = await import('/tracer.js');
        const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
        const r = await renderToy(SCENES[j.scene], { ...j, paper: hex(j.paper), spp: j.spp || spp });
        const c = document.createElement('canvas');
        c.width = r.w;
        c.height = r.h;
        c.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      },
      j,
      spp,
    );
    const buf = Buffer.from(b64, 'base64');
    await sharp(buf).png().toFile(path.join(out, j.name + '.png'));
    console.log(j.name, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  } catch (er) {
    console.log(j.name, 'FAILED', String(er.message).slice(0, 1500));
  }
}
await e.close();
srv.close();
process.exit(0);
