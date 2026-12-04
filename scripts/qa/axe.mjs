/** axe-core on every page at desktop and phone width, with the toys untouched and with their text showing. node scripts/qa/axe.mjs */
import fs from 'node:fs';
import { serve, edge } from './shot.mjs';
const axe = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const { srv, port } = await serve();
const e = await edge({ gpu: true });
const all = {};
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844, isMobile: true, hasTouch: true }])
  for (const r of ['', 'about.html', '404.html'])
    for (const open of r ? [false] : [false, true]) {
      const page = await e.browser.newPage();
      await page.setViewport({ deviceScaleFactor: 1, ...vp });
      await page.goto(`http://127.0.0.1:${port}/${r}`, { waitUntil: 'load' });
      await page.bringToFront();
      await new Promise((x) => setTimeout(x, 2600));
      if (open) {
        await page.evaluate(() => {
          document.documentElement.classList.add('going');
          document.documentElement.style.scrollBehavior = 'auto';
          document.querySelector('#made').scrollIntoView();
        });
        await new Promise((x) => setTimeout(x, 900));
        await page.evaluate(() => document.querySelector('.pull').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })));
        await new Promise((x) => setTimeout(x, 1800));
        await new Promise((x) => setTimeout(x, 600));
      }
      await page.evaluate(axe);
      const res = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, ex: v.nodes.slice(0, 5).map((n) => n.target.join(' ') + ' :: ' + (n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || '').slice(0, 170)) }));
      });
      for (const v of res) {
        const k = `${v.id} (${v.impact})`;
        (all[k] ??= { pages: new Set(), ex: new Set() }).pages.add(`${vp.width}/${r || 'home'}${open ? '+open' : ''}`);
        v.ex.forEach((x) => all[k].ex.add(x));
      }
      await page.close();
    }
for (const [k, v] of Object.entries(all)) console.log(k, '|', [...v.pages].join(' '), '\n   ', [...v.ex].slice(0, 8).join('\n    '));
if (!Object.keys(all).length) console.log('axe: no violations');
await e.close();
srv.close();
process.exit(0);
