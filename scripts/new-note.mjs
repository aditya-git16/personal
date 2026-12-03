// npm run new:note -- "title" --kind derivation [--project <work-slug>] [--draft]
// Scaffolds src/content/notes/<slug>/index.mdx with valid frontmatter and an empty body.
import fs from 'node:fs';
import path from 'node:path';

const KINDS = ['derivation', 'project-log', 'paper-notes', 'open-problem', 'essay'];
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const kind = flag('kind') ?? 'essay';
const project = flag('project');
const draft = args.includes('--draft');
const title = args.filter((a) => !a.startsWith('--')).join(' ').trim();
if (!title) {
  console.error('usage: npm run new:note -- "title" --kind derivation');
  process.exit(1);
}
if (!KINDS.includes(kind)) {
  console.error(`--kind must be one of: ${KINDS.join(', ')}`);
  process.exit(1);
}
if (kind === 'project-log' && !project) {
  console.error('project-log notes need --project <work-slug>, e.g. --project grad-shafranov');
  process.exit(1);
}
const slug = title.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-');
const dir = path.resolve('src/content/notes', slug);
if (fs.existsSync(dir) || fs.existsSync(`${dir}.mdx`)) {
  console.error(`already exists: ${path.relative(process.cwd(), dir)}`);
  process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
const lines = [
  '---',
  `title: ${JSON.stringify(title)}`,
  `date: ${today}`,
  'summary: ""',
  `kind: ${kind}`,
  'tags: []',
  ...(draft ? ['draft: true'] : []),
  ...(project ? [`project: ${JSON.stringify(project)}`] : []),
  ...(kind === 'paper-notes' ? ['paper_title: ""', 'paper_url: ""', 'paper_date: ""'] : []),
  '# bibliography: refs.bib',
  '---',
  '',
  '',
];
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.writeFileSync(path.join(dir, 'index.mdx'), lines.join('\n'));
console.log(`created ${path.relative(process.cwd(), path.join(dir, 'index.mdx'))}`);
console.log('fill in `summary` before building (the schema requires it).');
