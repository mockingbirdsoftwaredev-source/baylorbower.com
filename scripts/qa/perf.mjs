/**
 * Frame times while scrolling the whole page on the real GPU, and frames drawn while sitting still.
 *   node scripts/qa/perf.mjs [--mobile] [--cpu 4]
 */
import { serve, edge } from './shot.mjs';
const mobile = process.argv.includes('--mobile');
const cpu = process.argv.includes('--cpu') ? +process.argv[process.argv.indexOf('--cpu') + 1] : 1;
const { srv, port } = await serve();
const e = await edge({ gpu: true });
const page = await e.browser.newPage();
await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1.5 });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
if (cpu > 1) await page.emulateCPUThrottling(cpu);
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.bringToFront();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(4500);
const idle = {};
await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
for (const s of ['#top', '#ranch', '#made', '#startups', '#cooking', '#mockingbird', '#contact']) {
  await page.evaluate((s) => scrollTo(0, document.querySelector(s).offsetTop + 60), s);
  await wait(3500);
  idle[s] = await page.evaluate(async () => {
    const a = window.__d.frames;
    await new Promise((r) => setTimeout(r, 4000));
    return window.__d.frames - a;
  });
}
console.log('frames drawn in 4 idle seconds:', JSON.stringify(idle));
await page.evaluate(() => scrollTo(0, 0));
await wait(1200);
const res = await page.evaluate(async () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  const D = 14000;
  const times = [];
  const work = [];
  return await new Promise((done) => {
    const t0 = performance.now();
    let last = t0;
    const step = (t) => {
      times.push(t - last);
      last = t;
      const k = Math.min(1, (t - t0) / D);
      scrollTo(0, max * k);
      const w0 = performance.now();
      queueMicrotask(() => work.push(performance.now() - w0));
      if (k < 1) requestAnimationFrame(step);
      else {
        times.sort((a, b) => a - b);
        const q = (p) => +times[Math.floor(times.length * p)].toFixed(1);
        done({ frames: times.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), fps: +(1000 / (times.reduce((a, b) => a + b, 0) / times.length)).toFixed(1), over33: times.filter((x) => x > 33).length, dpr: window.__d.stage.dpr });
      }
    };
    requestAnimationFrame(step);
  });
});
console.log('scroll:', JSON.stringify(res));
console.log('renderer:', await page.evaluate(() => { const g = window.__d.stage.gl; const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; }));
await e.close();
srv.close();
process.exit(0);
