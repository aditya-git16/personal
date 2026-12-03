// Content helpers: URLs, ordering and cross-link checks.
import { getCollection, type CollectionEntry } from 'astro:content';

export type Work = CollectionEntry<'work'>;
export type Note = CollectionEntry<'notes'>;

/** URL path (without base) of a work entry. */
export const workPath = (w: Work): string => `/work/${w.id}/`;

export async function getWork(): Promise<Work[]> {
  const all = await getCollection('work');
  return all.sort((a, b) => b.data.updated.valueOf() - a.data.updated.valueOf());
}

export async function getNotes(): Promise<Note[]> {
  const all = await getCollection('notes', (n) => !(import.meta.env.PROD && n.data.draft));
  const slugs = new Set((await getWork()).map((w) => w.id));
  for (const n of all)
    if (n.data.project && !slugs.has(n.data.project))
      throw new Error(`notes/${n.id}: project "${n.data.project}" has no matching work entry`);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
