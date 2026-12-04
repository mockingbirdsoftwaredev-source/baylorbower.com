/** Lighthouse on the built site, phone and desktop. node scripts/qa/lh.mjs */
import lighthouse from 'lighthouse';
import { serve, edge } from './shot.mjs';
const { srv, port } = await serve();
const e = await edge({ gpu: true });
for (const form of ['mobile', 'desktop'])
  for (const p of ['', 'about.html']) {
    const r = await lighthouse(
      `http://127.0.0.1:${port}/${p}`,
      { port: e.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] },
      form === 'desktop'
        ? { extends: 'lighthouse:default', settings: { formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 }, emulatedUserAgent: false } }
        : undefined,
    );
    const a = r.lhr.audits;
    console.log(form.padEnd(8), (p || 'home').padEnd(14), Object.values(r.lhr.categories).map((x) => `${x.id} ${Math.round((x.score ?? 0) * 100)}`).join(' | '), '| LCP', a['largest-contentful-paint'].displayValue, 'TBT', a['total-blocking-time'].displayValue, 'CLS', a['cumulative-layout-shift'].displayValue, 'FCP', a['first-contentful-paint'].displayValue, 'SI', a['speed-index'].displayValue, a['total-byte-weight']?.displayValue);
    for (const cat of Object.values(r.lhr.categories))
      for (const ref of cat.auditRefs) {
        const x = a[ref.id];
        if (x && x.score !== null && x.score < 0.9 && ref.weight > 0)
          console.log('    ', cat.id, x.id, x.displayValue || '', (x.details?.items || []).slice(0, 4).map((i) => JSON.stringify(i.node?.snippet || i.url || i.description || i.source || i).slice(0, 150)).join(' ; '));
      }
  }
await e.close();
srv.close();
process.exit(0);
