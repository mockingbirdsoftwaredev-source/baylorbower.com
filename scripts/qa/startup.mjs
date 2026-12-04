/**
 * Scrolls and moves the mouse while the page is still starting up, the moment a real visitor (or Lighthouse's
 * resize) can wake the frame loop before the first layout is done. Fails on any script error.
 *   node scripts/qa/startup.mjs   (after a build)
 */
import { serve, edge } from './shot.mjs';

const { srv, port } = await serve();
const e = await edge({ gpu: true });
const errors = [];
let runs = 0;
for (const mobile of [false, true]) {
  for (let k = 0; k < 4; k++) {
    const page = await e.browser.newPage();
    await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
    page.on('pageerror', (er) => errors.push(`${mobile ? 'phone' : 'desktop'} run ${k}: ${er.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${mobile ? 'phone' : 'desktop'} run ${k}: ${m.text()}`));
    // from the first moment: scroll events and a nudge of the page every few milliseconds for three seconds
    await page.evaluateOnNewDocument((k) => {
      const t0 = performance.now();
      const id = setInterval(() => {
        if (performance.now() - t0 > 3000) return clearInterval(id);
        if (k % 2) scrollTo(0, (scrollY + 7) % 300);
        dispatchEvent(new Event('scroll'));
        dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 300 + (k * 37) % 500, clientY: 200 }));
      }, 4);
    }, k);
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
    await new Promise((ok) => setTimeout(ok, 4200));
    runs++;
    await page.close();
  }
}
await e.close();
srv.close();
console.log(`${runs} page loads with scrolling during startup: ${errors.length ? errors.length + ' errors' : 'no errors'}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 6).join('\n'));
process.exit(errors.length ? 1 : 0);
