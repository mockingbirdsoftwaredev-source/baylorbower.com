/**
 * Plays with every toy the way a visitor would, then checks each one noticed.
 *   node scripts/qa/play.mjs [--mobile] [--reduced] [--shots .qa/play]
 */
import { serve, edge } from './shot.mjs';
import fs from 'node:fs';
import path from 'node:path';

const mobile = process.argv.includes('--mobile');
const reduced = process.argv.includes('--reduced');
const out = path.resolve(process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '.qa/play' + (mobile ? 'm' : ''));
fs.mkdirSync(path.dirname(out), { recursive: true });
const { srv, port } = await serve();
const e = await edge({ gpu: true });
const page = await e.browser.newPage();
await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 });
if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
const logs = [];
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (er) => logs.push('pageerror: ' + er.message + (er.stack || '').split('\n')[1]));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.bringToFront();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(3600);
await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
const go = async (sel, off = 0) => {
  await page.evaluate((s, o) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY + o), sel, off);
  await wait(1500);
};
const box = (sel, i = 0) =>
  page.evaluate(
    (s, i) => {
      const r = document.querySelectorAll(s)[i].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    },
    sel,
    i,
  );
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const ptr = mobile
  ? { down: (x, y) => touch('touchStart', [{ x, y }]), move: (x, y) => touch('touchMove', [{ x, y }]), up: () => touch('touchEnd', []) }
  : {
      down: async (x, y) => {
        await page.mouse.move(x, y);
        await page.mouse.down();
      },
      move: (x, y) => page.mouse.move(x, y),
      up: () => page.mouse.up(),
    };
const dragTo = async (a, b, n = 16) => {
  await ptr.down(a.x, a.y);
  for (let i = 1; i <= n; i++) {
    await ptr.move(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n);
    await wait(16);
  }
  await ptr.up();
};
const tap = async (p) => {
  if (mobile) {
    await ptr.down(p.x, p.y);
    await wait(40);
    await ptr.up();
  } else await page.mouse.click(p.x, p.y);
  await wait(140);
};
const shot = (n) => page.screenshot({ path: `${out}-${n}.png` });
const text = (sel) => page.evaluate((s) => document.querySelector(s)?.textContent.trim(), sel);
const done = () => page.evaluate(() => [...window.__d.done]);
const results = {};
const said = {};
const step = async (id, fn) => {
  try {
    await fn();
  } catch (er) {
    logs.push(`${id}: ${er.message.split('\n')[0]}`);
  }
  await wait(500);
  results[id] = (await done()).includes(id);
};

await step('top', async () => {
  const r = await box('.ring');
  await ptr.down(r.x, r.y);
  for (let i = 1; i <= 20; i++) {
    await ptr.move(r.x - i * 4, r.y + i * 11);
    await wait(18);
  }
  await wait(500);
  await shot('0a-straight');
  await ptr.up();
  await wait(1500);
  await shot('0b-back');
});
await step('ranch', async () => {
  await go('#ranch', mobile ? 120 : 60);
  await shot('1a-ranch');
  for (let k = 0; k < 3; k++) {
    const q = await page.evaluate(() => {
      const s = window.__d.chapters[1].spans.find((q) => q.down);
      return s && { a: { x: s.free.x, y: s.free.y - scrollY }, b: { x: s.a.x, y: s.a.y - scrollY } };
    });
    if (!q) break;
    await dragTo(q.a, q.b, 22);
    await wait(700);
  }
  await wait(2600);
  await shot('1b-fixed');
});
await step('made', async () => {
  await go('#made', mobile ? 290 : 0);
  const names = [await text('.out b')];
  for (let k = 0; k < 9; k++) {
    const r = await box('.pull');
    await ptr.down(r.x, r.y);
    for (let i = 1; i <= 12; i++) {
      await ptr.move(r.x + i * 3, r.y + i * 8);
      await wait(14);
    }
    if (!k) await shot('2a-pull');
    await ptr.up();
    await wait(1700);
    names.push(await page.evaluate(() => document.querySelector('#made .out').lastElementChild.querySelector('b').textContent));
    if (!k) await shot('2b-next');
  }
  said.made = names.join(' | ');
  said.madeNodes = await page.evaluate(() => document.querySelector('#made .out').children.length);
});
await step('startups', async () => {
  await go('#startups', mobile ? 260 : 120);
  const moves = [-60, 30, -60, 60, -70];
  for (let i = 0; i < 5; i++) {
    const b = await box('.bead', i);
    await dragTo(b, { x: b.x, y: b.y + moves[i] }, 10);
    await wait(200);
  }
  await wait(700);
  await shot('3-chart');
});
await step('mockingbird', async () => {
  await go('#mockingbird', mobile ? 250 : 100);
  for (const i of [2, 3, 5, 4, 2]) {
    await tap(await box('.key', i));
    await wait(170);
  }
  await shot('5a-pluck');
  await wait(1900);
  await shot('5b-sing');
  await wait(2600);
});
await step('cooking', async () => {
  await go('#cooking', mobile ? 300 : 0);
  said.dish0 = await text('.dish b');
  const c = await box('.fork');
  await ptr.down(c.x + 40, c.y);
  for (let i = 0; i < 80; i++) {
    const a = i * 0.3;
    await ptr.move(c.x + Math.cos(a) * 40, c.y + Math.sin(a) * 40);
    await wait(14);
  }
  await ptr.up();
  await wait(2600);
  await shot('6a-twirl');
  said.dish1 = await page.evaluate(() => document.querySelector('.dish').lastElementChild.textContent);
  await tap(await box('.fork'));
  await wait(3200);
  said.dish2 = await page.evaluate(() => document.querySelector('.dish').lastElementChild.textContent);
  await shot('6b-tap');
});
await step('contact', async () => {
  await go('#contact', 0);
  // reaching for the call button rings the can (a mouse over it, or keyboard focus on a phone)
  if (mobile) await page.focus('#contact .can a');
  else {
    const b = await box('#contact .can a');
    await page.mouse.move(b.x - 200, b.y - 60);
    await page.mouse.move(b.x, b.y, { steps: 6 });
  }
  await wait(600);
  await shot('9a-can');
  said.book = await page.evaluate(() => document.querySelector('#contact .can a').href);
  await page.evaluate(() => scrollTo(0, 1e6));
  await wait(2200);
  await shot('9b-foot');
});
// a thrown jack finds its way back onto the cord, even while the page keeps moving
let thrown = false;
try {
  await go('#made', mobile ? 120 : 0);
  const jb = await box('#jack button');
  await dragTo(jb, { x: jb.x + 90, y: jb.y - 140 }, 5);
  for (let k = 0; k < 45; k++) {
    await page.evaluate(() => scrollBy(0, 16));
    await wait(50);
  }
  await wait(500);
  thrown = await page.evaluate(() => window.__d.jack.mode === 'ride');
} catch (er) {
  logs.push('throw: ' + er.message.split('\n')[0]);
}
console.log('thrown jack back on the cord:', thrown);
const n = Object.values(results).filter(Boolean).length;
console.log(`${n} of ${Object.keys(results).length}`, JSON.stringify(results));
console.log(JSON.stringify(said, null, 1));
console.log(logs.filter((l) => !/favicon/.test(l)).slice(0, 20).join('\n') || 'no console errors');
await e.close();
srv.close();
process.exit(n === Object.keys(results).length ? 0 : 1);
