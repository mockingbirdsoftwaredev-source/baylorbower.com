/** Text contrast against the sky behind it (axe cannot judge gradients). node scripts/qa/contrast.mjs */
import { serve, edge } from './shot.mjs';
const { srv, port } = await serve();
const e = await edge({ gpu: true });
let low = 0;
for (const vp of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 820, height: 1180 }, { width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 360, height: 640, isMobile: true, hasTouch: true }]) {
  const page = await e.browser.newPage();
  await page.setViewport({ deviceScaleFactor: 1, ...vp });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 2600));
  const rows = await page.evaluate(() => {
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (c) => {
      const f = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
    };
    const ratio = (a, b) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const out = [];
    for (const sec of document.querySelectorAll('.ch')) {
      if (sec.id === 'sky') continue;
      const cs = getComputedStyle(sec);
      const A = hex(cs.getPropertyValue('--a').trim());
      const B = hex(cs.getPropertyValue('--b').trim());
      const r = sec.getBoundingClientRect();
      for (const el of sec.querySelectorAll('p:not(.vh),h2,label,.bar a,.out b,.out span,.bead-tag,.bead-tag small,.links a,.acts button,.ends span')) {
        const q = el.getBoundingClientRect();
        if (!q.width || el.closest('.btn')) continue;
        let op = 1;
        for (let n = el; n && n !== sec; n = n.parentElement) op *= +getComputedStyle(n).opacity;
        if (el.closest('.ends')) op = 1;
        const ink = getComputedStyle(el).color.match(/[\d.]+/g).slice(0, 3).map(Number);
        const size = parseFloat(getComputedStyle(el).fontSize);
        let worst = 99;
        for (const y of [q.top, q.bottom]) {
          const t = Math.min(1, Math.max(0, (y - r.top) / r.height));
          const bg = A.map((v, i) => v + (B[i] - v) * t);
          const fg = ink.map((v, i) => v * op + bg[i] * (1 - op));
          worst = Math.min(worst, ratio(fg, bg));
        }
        out.push([sec.id, (el.className || el.tagName) + ' ' + el.textContent.trim().slice(0, 24), +worst.toFixed(2), size]);
      }
    }
    return out;
  });
  rows.sort((a, b) => a[2] - b[2]);
  const bad = rows.filter((x) => x[2] < (x[3] >= 24 ? 3 : 4.5));
  low += bad.length;
  console.log(vp.width, 'lowest:', rows.slice(0, 4).map((x) => `${x[0]} "${x[1]}" ${x[2]}`).join(' | '));
  for (const b of bad) console.log('   LOW', b.join(' '));
  await page.close();
}
await e.close();
srv.close();
process.exit(low ? 1 : 0);
