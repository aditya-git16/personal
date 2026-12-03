// Copy KaTeX's stylesheet and fonts into public/katex so pages with math can link them.
// Pages without math never load this CSS. Runs before dev and build.
import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve('node_modules/katex/dist');
const dst = path.resolve('public/katex');
fs.mkdirSync(path.join(dst, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(src, 'katex.min.css'), path.join(dst, 'katex.min.css'));
for (const f of fs.readdirSync(path.join(src, 'fonts'))) if (f.endsWith('.woff2'))
  fs.copyFileSync(path.join(src, 'fonts', f), path.join(dst, 'fonts', f));
