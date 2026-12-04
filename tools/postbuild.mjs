// Runs after vite build: font preloads, root paths in the 404 page, and a few hard checks.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const read = (f) => fs.readFileSync(path.join(dist, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(dist, f), s);
const assets = fs.readdirSync(path.join(dist, 'assets'));
const font = (n) => assets.find((a) => a.startsWith(n) && a.endsWith('.woff2'));

const preload = [font('fraunces'), font('inter')].map((f) => `<link rel="preload" href="./assets/${f}" as="font" type="font/woff2" crossorigin>`).join('\n');
for (const f of ['index.html', 'about.html']) {
  let s = read(f);
  if (!s.includes('rel="preload"')) s = s.replace('<link rel="icon"', preload + '\n<link rel="icon"');
  write(f, s);
}
// the 404 page is served at any depth, so its paths start at the root
write('404.html', read('404.html').replaceAll('"./', '"/'));

// ---- checks ----
const bad = [];
for (const f of ['index.html', 'about.html', '404.html']) {
  const s = read(f);
  for (const [name, re] of [
    ['em dash', /—|&mdash;/],
    ['en dash', /–|&ndash;/],
    ['DFW', /\bDFW\b/],
    ['plain email', /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i],
    ['phone number', /\(?\d{3}\)?[ -.]\d{3}[ -.]\d{4}/],
  ])
    if (re.test(s.replace(/"@[a-z]+":/g, '').replace(/medium\.com\/@\w+|youtube\.com\/@\w+/g, ''))) bad.push(`${f}: ${name}`);
  for (const m of s.matchAll(/(?:href|src)="(?!https?:|mailto:|#|data:)([^"#?]+)/g)) {
    const t = m[1].replace(/^\.?\//, '');
    if (t && !fs.existsSync(path.join(dist, t))) bad.push(`${f}: missing ${m[1]}`);
  }
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch (e) {
      bad.push(`${f}: JSON-LD ${e.message}`);
    }
  }
}
const js = assets.filter((a) => a.endsWith('.js')).map((a) => read('assets/' + a)).join('');
for (const m of js.matchAll(/(?:toys|photos)\/[a-z0-9-]+\.webp/g)) if (!fs.existsSync(path.join(dist, m[0]))) bad.push('js: missing ' + m[0]);
if (/—/.test(js)) bad.push('js: em dash');
if (/[a-z0-9._-]+@(gmail|outlook|yahoo|icloud).com/i.test(js)) bad.push('js: plain email');

const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log('dist', (size(dist) / 1024).toFixed(0) + ' KB');
if (bad.length) {
  console.error('CHECK FAILED\n ' + [...new Set(bad)].join('\n '));
  process.exit(1);
}
console.log('checks passed');
