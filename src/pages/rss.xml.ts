import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getNotes, getWork, notePath, workPath } from '../lib/content.ts';
import { SITE, url } from '../lib/site.ts';

export async function GET(context: APIContext) {
  const [notes, work] = await Promise.all([getNotes(), getWork()]);
  return rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site!,
    items: [
      ...notes.map((n) => ({ title: n.data.title, pubDate: n.data.date, description: n.data.summary, link: url(notePath(n)) })),
      ...work.map((w) => ({ title: w.data.title, pubDate: w.data.updated, description: w.data.summary, link: url(workPath(w)) })),
    ].sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf()),
  });
}
