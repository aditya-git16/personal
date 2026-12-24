// Content helpers: URLs, ordering and cross-link checks.
import { getCollection, type CollectionEntry } from 'astro:content';

export type Work = CollectionEntry<'work'>;
export type Note = CollectionEntry<'notes'>;

/** URL path (without base) of a work entry. */
export const workPath = (w: Work): string => `/research/${w.id}/`;

/** URL path (without base) of a note. */
export const notePath = (n: Note): string => `/writing/${n.id}/`;

export const TRACK_LABELS: Record<Work['data']['track'], string> = {
  plasma: 'Plasma',
  ml: 'Machine learning',
  nuclear: 'Nuclear',
  materials: 'Materials',
  combined: 'Combined',
  'low-temperature': 'Low-temperature plasma',
  software: 'Software',
};
export const STATUS_LABELS: Record<Work['data']['status'], string> = { 'in-progress': 'in progress', done: 'done' };
export const KIND_LABELS: Record<Note['data']['kind'], string> = {
  derivation: 'Derivation',
  'project-log': 'Project log',
  'paper-notes': 'Paper notes',
  'open-problem': 'Open problem',
  essay: 'Essay',
};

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
