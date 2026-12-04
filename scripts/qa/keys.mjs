/** Every toy with the keyboard alone, sound on. node scripts/qa/keys.mjs */
import { serve, edge } from './shot.mjs';
const { srv, port } = await serve();
const e = await edge({ gpu: true });
const page = await e.browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
const logs = [];
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && !/favicon/.test(m.text()) && logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (er) => logs.push('pageerror: ' + er.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.bringToFront();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(3500);
await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
const key = async (sel, k = 'Enter', i = 0, n = 1) => {
  await page.evaluate((s, i) => document.querySelectorAll(s)[i]?.focus(), sel, i);
  for (let j = 0; j < n; j++) {
    await page.keyboard.press(k);
    await wait(90);
  }
};
await key('.ring');
await wait(2800);
await key('[data-sound-on]');
for (let i = 0; i < 3; i++) {
  await key('.wirehandle');
  await wait(400);
}
await wait(500);
await key('.pull');
await wait(2400);
await key('.bead', 'ArrowUp', 0, 3);
await wait(400);
await key('.fork', 'Enter', 0, 1);
await wait(3600);
for (const i of [0, 2, 4, 3]) {
  await key('.key', 'Enter', i);
  await wait(200);
}
await wait(4600);
// focusing the call button rings the can
await page.evaluate(() => document.querySelector('#contact .can a').focus());
await wait(500);
const f = await page.evaluate(() => [...window.__d.done]);
const ALL = 7;
console.log(`keyboard only: ${f.length} of ${ALL}:`, f.join(' '));
console.log('sound on:', await page.evaluate(() => document.querySelector('.snd').getAttribute('aria-pressed')), '| focus after turning it on:', await page.evaluate(() => document.activeElement.className || document.activeElement.id));
// focus is always visible and nothing is a trap
const order = [];
await page.evaluate(() => {
  document.activeElement.blur();
  scrollTo(0, 0);
});
for (let i = 0; i < 66; i++) {
  await page.keyboard.press('Tab');
  order.push(
    await page.evaluate(() => {
      const a = document.activeElement;
      const r = a.getBoundingClientRect();
      const seen = r.width > 0 && r.height > 0 && r.bottom > -2 && r.top < innerHeight + 2;
      return (a.getAttribute('aria-label') || a.textContent || a.id || a.tagName).trim().slice(0, 24) + (seen ? '' : ' [OFF SCREEN]');
    }),
  );
}
console.log('tab order:', order.join(' > '));
console.log(logs.slice(0, 10).join('\n') || 'no console errors');
await e.close();
srv.close();
process.exit(f.length === ALL ? 0 : 1);
