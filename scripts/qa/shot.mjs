/**
 * Screenshot harness. Serves dist/ itself, drives the installed Edge over CDP.
 *
 *   node scripts/qa/shot.mjs --path / --at 0,900,1800 --w 1440 --h 900 --out .impeccable/review/x
 *   flags: --mobile  --reduced  --wait 2500  --full  --eval "js"  --nogl  --gpu
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import puppeteer from 'puppeteer-core';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    const v = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true;
    args[k] = v;
  }
}
const ROOT = path.resolve(process.env.SHOT_ROOT || path.resolve(import.meta.dirname, '../../dist'));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain', '.xml': 'application/xml', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' };

export function serve(root = ROOT) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(root, p);
    if (p.endsWith('/')) f = path.join(f, 'index.html');
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = fs.existsSync(f + '.html') ? f + '.html' : path.join(f, 'index.html');
    if (!fs.existsSync(f)) {
      const nf = path.join(root, '404.html');
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : 'not found');
    }
    const size = fs.statSync(f).size;
    const type = TYPES[path.extname(f)] || 'application/octet-stream';
    const range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
    if (range) {
      const a = +range[1];
      const b = range[2] ? +range[2] : size - 1;
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${a}-${b}/${size}`, 'accept-ranges': 'bytes', 'content-length': b - a + 1 });
      return fs.createReadStream(f, { start: a, end: b }).pipe(res);
    }
    res.writeHead(200, { 'content-type': type, 'content-length': size, 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

export async function edge({ gpu = false } = {}) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mbx-'));
  const flags = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required', '--disable-features=CalculateNativeWinOcclusion', '--disable-extensions', '--disable-component-extensions-with-background-pages', '--disable-background-networking', '--disable-component-update', '--disable-default-apps', '--disable-sync'];
  if (gpu) flags.push('--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist');
  else flags.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist');
  flags.push('about:blank');
  const proc = spawn(EDGE, flags, { stdio: 'ignore', detached: false });
  let ws = null;
  for (let i = 0; i < 80 && !ws; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try {
      ws = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl;
    } catch {}
  }
  if (!ws) throw new Error('edge did not start');
  const browser = await puppeteer.connect({ browserWSEndpoint: ws, defaultViewport: null });
  return {
    browser,
    port,
    async close() {
      try {
        await browser.close();
      } catch {}
      proc.kill();
      setTimeout(() => fs.rm(dir, { recursive: true, force: true }, () => {}), 400);
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const { srv, port } = await serve();
  const e = await edge({ gpu: !!args.gpu });
  const page = await e.browser.newPage();
  const mobile = !!args.mobile;
  const w = +(args.w || (mobile ? 390 : 1440));
  const h = +(args.h || (mobile ? 844 : 900));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: +(args.dpr || 1), isMobile: mobile, hasTouch: mobile });
  await page.setCacheEnabled(false);
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  if (args.reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (args.nogl) await page.evaluateOnNewDocument(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  if (args.nojs) await page.setJavaScriptEnabled(false);
  const logs = [];
  page.on('console', (m) => ['error', 'warn', 'warning'].includes(m.type()) && logs.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (er) => logs.push('pageerror: ' + er.message));
  page.on('requestfailed', (r) => logs.push('failed: ' + r.url() + ' ' + (r.failure()?.errorText || '')));
  page.on('response', (r) => r.status() >= 400 && logs.push(`${r.status()}: ${r.url()}`));
  const rel = args.path && args.path !== true ? String(args.path) : '';
  await page.goto(`http://127.0.0.1:${port}/${rel}`, { waitUntil: 'load' });
  const wait = +(args.wait || 2500);
  await new Promise((r) => setTimeout(r, wait));
  const out = path.resolve(args.out || '.impeccable/review/shot');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (args.eval) console.log('eval:', JSON.stringify(await page.evaluate(args.eval)));
  if (args.full) {
    await page.screenshot({ path: `${out}.png`, fullPage: true });
  } else {
    for (const at of String(args.at || '0').split(',')) {
      let y = at;
      if (/^#/.test(at)) {
        const [sel, off] = at.split('+');
        y = await page.evaluate((s, o) => { const el = document.querySelector(s); return el ? el.getBoundingClientRect().top + scrollY + o : 0; }, sel, +(off || 0));
      }
      await page.evaluate((v) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, +v); }, y);
      await page.bringToFront().catch(() => {});
      await new Promise((r) => setTimeout(r, +(args.settle || 1600)));
      if (args.after) await page.evaluate(args.after);
      if (args.after) await new Promise((r) => setTimeout(r, +(args.settle || 1600)));
      const name = String(at).replace(/[^\w+-]/g, '');
      await page.screenshot({ path: `${out}-${name}.png` });
    }
  }
  if (args.report) console.log(JSON.stringify(await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, vw: innerWidth, cls: document.documentElement.className, ink: document.documentElement.dataset.ink, P: window.__director?.P, n: window.__director?.stage?.n, vis: document.visibilityState, gl: (() => { const g = window.__director?.stage?.gl; const e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })() }))));
  if (logs.length) console.log([...new Set(logs)].slice(0, 25).join('\n'));
  await e.close();
  srv.close();
}
