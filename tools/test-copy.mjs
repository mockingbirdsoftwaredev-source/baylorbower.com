// Hidden test copy for checking the site on real phones, before the real domain.
//   npm run build && node tools/test-copy.mjs && npx wrangler deploy --config deploy/wrangler.jsonc
// Copies dist/ into deploy/site/ and keeps search engines out of it: an X-Robots-Tag header on every response and a
// robots.txt that disallows everything. Links inside stay exactly as built (mockingbirdsoftware.dev).
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('deploy/site');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync('dist', out, { recursive: true });
for (const f of ['CNAME', 'sitemap.xml']) fs.rmSync(path.join(out, f), { force: true });
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(out, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n');
const files = fs.readdirSync(out, { recursive: true }).filter((f) => fs.statSync(path.join(out, f)).isFile());
console.log(`test copy ready in deploy/site: ${files.length} files, not indexed`);
