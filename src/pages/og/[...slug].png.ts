// Text-only Open Graph images, rendered at build time with Satori → resvg.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import type { APIContext } from 'astro';
import { getNotes, getWork } from '../../lib/content.ts';

const font = (f: string) => fs.readFileSync(path.resolve(process.cwd(), 'node_modules/@fontsource/jetbrains-mono/files', f));
const regular = font('jetbrains-mono-latin-400-normal.woff');
const bold = font('jetbrains-mono-latin-700-normal.woff');

export async function getStaticPaths() {
  const [notes, work] = await Promise.all([getNotes(), getWork()]);
  const pages = [
    { slug: 'index', title: 'computational plasma physics', kicker: 'fusion · plasma–materials interaction · machine learning' },
    { slug: 'work', title: 'work', kicker: 'projects' },
    { slug: 'notes', title: 'notes', kicker: 'derivations, logs and paper notes' },
    { slug: 'about', title: 'about', kicker: 'energy science & engineering, iit delhi' },
    ...notes.map((n) => ({ slug: `notes/${n.id}`, title: n.data.title, kicker: n.data.kind.replace('-', ' ') })),
    ...work.map((w) => ({ slug: `work/${w.id}`, title: w.data.title, kicker: w.data.track })),
  ];
  return pages.map((p) => ({ params: { slug: p.slug }, props: p }));
}

const h = (type: string, style: Record<string, unknown>, children: unknown) => ({ type, props: { style, children } });

export async function GET({ props }: APIContext) {
  const { title, kicker } = props as { title: string; kicker: string };
  const svg = await satori(
    h('div', { width: 1200, height: 630, display: 'flex', background: '#0b0c10', color: '#d8d6cf', fontFamily: 'mono', padding: 64 }, [
      h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 1072, height: 502 }, [
        h('div', { fontSize: 26, color: '#7d7b74' }, 'aditya anand'),
        h('div', { display: 'flex', flexDirection: 'column' }, [
          h('div', { fontSize: 22, color: '#ff6a1f', marginBottom: 18 }, kicker),
          h('div', { fontSize: title.length > 48 ? 42 : 54, fontWeight: 700, lineHeight: 1.2 }, title),
        ]),
        h('div', { fontSize: 20, color: '#7d7b74' }, 'aditya-git16.github.io/personal'),
      ]),
    ]) as never,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'mono', data: regular, weight: 400, style: 'normal' },
        { name: 'mono', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
  const png = new Resvg(svg).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
