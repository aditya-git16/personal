// npm run new:work -- my-slug "Project title"
// Scaffolds src/content/work/<slug>/index.mdx with valid frontmatter and an empty body.
import fs from 'node:fs';
import path from 'node:path';

const [slug, ...rest] = process.argv.slice(2);
const title = rest.join(' ').trim();
if (!slug || !title || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('usage: npm run new:work -- my-slug "Project title"   (slug: lowercase letters, digits, hyphens)');
  process.exit(1);
}
const dir = path.resolve('src/content/work', slug);
if (fs.existsSync(dir)) {
  console.error(`already exists: ${path.relative(process.cwd(), dir)}`);
  process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
const fm = [
  '---',
  `title: ${JSON.stringify(title)}`,
  'track: plasma # plasma | ml | nuclear | materials | combined | low-temperature | software',
  'status: in-progress # in-progress | done',
  `started: ${today}`,
  `updated: ${today}`,
  'summary: ""',
  'verification: "" # the test the code was checked against (required unless track: software)',
  '# repo: https://github.com/aditya-git16/…',
  '# portfolio_figure: { src: ./figure.svg, caption: "" }',
  'tags: []',
  '---',
  '',
  '',
];
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.writeFileSync(path.join(dir, 'index.mdx'), fm.join('\n'));
console.log(`created ${path.relative(process.cwd(), path.join(dir, 'index.mdx'))}`);
console.log('fill in `summary` and `verification` before building (the schema requires them).');
