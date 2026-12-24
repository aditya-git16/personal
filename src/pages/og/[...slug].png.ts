// Text-only Open Graph images, rendered at build time with Satori → resvg.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import type { APIContext } from 'astro';
import { getNotes, getWork, KIND_LABELS, TRACK_LABELS } from '../../lib/content.ts';

// Arimo has the same metrics as Arial, which cannot be bundled
const font = (f: string) => fs.readFileSync(path.resolve(process.cwd(), 'node_modules/@fontsource/arimo/files', f));
const regular = font('arimo-latin-400-normal.woff');
const bold = font('arimo-latin-700-normal.woff');

export async function getStaticPaths() {
  const [notes, work] = await Promise.all([getNotes(), getWork()]);
  const pages = [
    { slug: 'index', title: 'Computational plasma physics', kicker: 'Fusion · Plasma–materials interaction · Machine learning' },
    { slug: 'research', title: 'Research', kicker: 'Computational plasma physics' },
    { slug: 'writing', title: 'Writing', kicker: 'Derivations, project logs and paper notes' },
    ...notes.map((n) => ({ slug: `writing/${n.id}`, title: n.data.title, kicker: KIND_LABELS[n.data.kind] })),
    ...work.map((w) => ({ slug: `research/${w.id}`, title: w.data.title, kicker: TRACK_LABELS[w.data.track] })),
  ];
  return pages.map((p) => ({ params: { slug: p.slug }, props: p }));
}

const h = (type: string, style: Record<string, unknown>, children: unknown) => ({ type, props: { style, children } });

export async function GET({ props }: APIContext) {
  const { title, kicker } = props as { title: string; kicker: string };
  const svg = await satori(
    h('div', { width: 1200, height: 630, display: 'flex', background: '#ffffff', color: '#222222', fontFamily: 'sans', padding: 64 }, [
      h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 1072, height: 502 }, [
        h('div', { fontSize: 26, color: '#666666' }, 'Aditya Anand'),
        h('div', { display: 'flex', flexDirection: 'column' }, [
          h('div', { fontSize: 22, color: '#1549a1', marginBottom: 18 }, kicker),
          h('div', { fontSize: title.length > 48 ? 42 : 54, fontWeight: 700, lineHeight: 1.2 }, title),
        ]),
        h('div', { fontSize: 20, color: '#666666' }, 'aditya-git16.github.io/personal'),
      ]),
    ]) as never,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'sans', data: regular, weight: 400, style: 'normal' },
        { name: 'sans', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
  const png = new Resvg(svg).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
