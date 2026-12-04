// Subset the two open-source (OFL) families to the characters the site uses. node tools/fonts.mjs
import fs from 'node:fs';
import subsetFont from 'subset-font';
let chars = '';
for (let i = 0x20; i < 0x7f; i++) chars += String.fromCharCode(i);
chars += '‘’“”…·×éáñ°©';
const nm = 'node_modules/@fontsource-variable/';
const jobs = [
  ['fraunces/files/fraunces-latin-full-normal.woff2', 'fraunces.woff2', { opsz: 44, wght: 300, SOFT: 0, WONK: 0 }],
  ['inter/files/inter-latin-wght-normal.woff2', 'inter.woff2', { wght: { min: 400, max: 600 } }],
];
for (const f of fs.readdirSync('src/fonts')) fs.rmSync('src/fonts/' + f);
for (const [src, out, axes] of jobs) {
  const buf = await subsetFont(fs.readFileSync(nm + src), chars, { targetFormat: 'woff2', variationAxes: axes });
  fs.writeFileSync('src/fonts/' + out, buf);
  console.log(out, (buf.length / 1024).toFixed(1) + ' KB');
}
