/**
 * Proves the pages are complete in the HTML response: every word a visitor can read after the scripts have run
 * (the toys, the bead labels, whatever the box and the fork hand over) is already in the HTML a crawler gets
 * with no JavaScript. AI crawlers do not run scripts, so anything a script adds would be invisible to them.
 *   node scripts/qa/ssr.mjs   (after a build)
 */
import { serve, edge } from './shot.mjs';

const words = (s) => new Set((s.toLowerCase().replace(/’/g, "'").match(/[a-z0-9$][a-z0-9$,.'%-]*[a-z0-9%]|[a-z0-9]/g) || []).map((w) => w.replace(/[.,]+$/, '')));
const { srv, port } = await serve();
const e = await edge({ gpu: true });
const page = await e.browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const bad = [];
for (const p of ['/', '/about.html', '/404.html']) {
  const url = `http://127.0.0.1:${port}${p}`;
  // what a crawler gets: the HTML response itself, parsed without running anything
  const html = await fetch(url, { headers: { 'user-agent': 'GPTBot/1.2 (ssr check)' } }).then((x) => x.text());
  // what a visitor sees: the same page after the scripts ran and every toy handed over everything it has
  await page.goto(url, { waitUntil: 'load' });
  await wait(4000);
  await page.evaluate(() => {
    const ch = window.__d?.chapters ?? [];
    const made = ch.find((c) => c.id === 'made');
    const cooking = ch.find((c) => c.id === 'cooking');
    for (let i = 0; i < 6; i++) made?.next?.();
    for (let i = 0; i < 14; i++) cooking?.serve?.();
  });
  await wait(600);
  const { raw, seen } = await page.evaluate((html) => {
    const strip = (root) => {
      for (const x of root.querySelectorAll('script,style,template,noscript')) x.remove();
      return root.textContent;
    };
    return { raw: strip(new DOMParser().parseFromString(html, 'text/html').body), seen: strip(document.body.cloneNode(true)) };
  }, html);
  const R = words(raw);
  const jsOnly = [...words(seen)].filter((w) => !R.has(w));
  console.log(`${p.padEnd(12)} ${String(R.size).padStart(4)} words in the HTML, ${jsOnly.length} added by scripts${jsOnly.length ? ': ' + jsOnly.join(' ') : ''}`);
  if (jsOnly.length) bad.push(p);
}
await e.close();
srv.close();
console.log(bad.length ? `NOT complete in the HTML: ${bad.join(', ')}` : 'Every page is complete in the HTML response.');
process.exit(bad.length ? 1 : 0);
