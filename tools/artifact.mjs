// Private preview build for claude.ai Artifacts: one page with its script, styles and fonts inline, pictures as files.
// node tools/artifact.mjs  (after npm run build)  ->  preview/index.html + preview/{toys,photos}/*
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('preview');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const read = (f) => fs.readFileSync(path.join('dist', f), 'utf8');
const assets = fs.readdirSync('dist/assets');
const font = (n) => {
  const f = assets.find((a) => a.startsWith(n) && a.endsWith('.woff2'));
  return 'data:font/woff2;base64,' + fs.readFileSync('dist/assets/' + f).toString('base64');
};
const inlineCss = (name) =>
  read('assets/' + name)
    .replace(/url\(\.\/(fraunces|inter)[^)]*\)/g, (_, n) => `url(${font(n)})`)
    .replace(/url\(\.\.\//g, 'url(');
const css = assets.find((a) => a.startsWith('index') && a.endsWith('.css'));
const css2 = assets.find((a) => a.startsWith('about') && a.endsWith('.css'));
const js = assets.find((a) => a.startsWith('index') && a.endsWith('.js'));

// Mockingbird links stay exactly as built: mockingbirdsoftware.dev, the primary address (Baylor, December 4, 2026).
let html = read('index.html');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
const page = `<title>Baylor Bower</title>
<meta name="claude:viewport-fit-sides" content="cover">
<script>document.documentElement.className+=" js"</script>
<style>${inlineCss(css)}
/* preview only */
.copy,.bar,.links,.foot,#contact .toy{padding-left:max(var(--gutter),env(safe-area-inset-left,0px));padding-right:max(var(--gutter),env(safe-area-inset-right,0px))}
</style>
${body.replace(/<script type="module"[\s\S]*?<\/script>/g, '')}
<script type="module">${fs.readFileSync('dist/assets/' + js, 'utf8').replace(/<\/script/g, '<\\/script')}</script>
`;
fs.writeFileSync(path.join(out, 'index.html'), page);

let about = read('about.html')
  .replace(/<link rel="preload"[^>]*>\n?/g, '')
  .replace(/<link rel="stylesheet"[^>]*>/, `<style>${inlineCss(css2)}</style>`)
  .replaceAll('href="./"', 'href="index.html"')
  .replaceAll('href="./#contact"', 'href="index.html#contact"');
fs.writeFileSync(path.join(out, 'about.html'), about);
fs.copyFileSync('dist/grain.png', path.join(out, 'grain.png'));
fs.copyFileSync('dist/mockingbird-mark.svg', path.join(out, 'mockingbird-mark.svg'));

const dirs = ['toys', 'photos'].filter((d) => fs.existsSync('dist/' + d));
for (const d of dirs) {
  fs.mkdirSync(path.join(out, d));
  for (const f of fs.readdirSync('dist/' + d)) fs.copyFileSync(`dist/${d}/${f}`, path.join(out, d, f));
}
const list = [];
for (const d of dirs) for (const f of fs.readdirSync(path.join(out, d))) list.push(`${d}/${f}`);
list.push('about.html', 'grain.png', 'mockingbird-mark.svg');
fs.writeFileSync('preview-files.json', JSON.stringify(Object.fromEntries(list.map((f) => [f, `preview/${f}`])), null, 1));
console.log('preview built:', (fs.statSync(path.join(out, 'index.html')).size / 1024).toFixed(0) + ' KB page,', list.length, 'files');
