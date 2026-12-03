import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// `notes/<slug>.mdx` or `notes/<slug>/index.mdx` (figures and data live beside the post).
const idFromPath = ({ entry }: { entry: string }) => entry.replace(/(\/index)?\.mdx?$/, '');

const TRACKS = ['plasma', 'ml', 'nuclear', 'materials', 'combined', 'low-temperature', 'software'] as const;
const KINDS = ['derivation', 'project-log', 'paper-notes', 'open-problem', 'essay'] as const;

const work = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/work', generateId: idFromPath }),
  schema: ({ image }) => {
    const figure = z.object({ src: image(), caption: z.string().min(1), source: z.url().optional() });
    return z
      .object({
        title: z.string().min(1),
        track: z.enum(TRACKS),
        portfolio_figure: figure.optional(),
        status: z.enum(['in-progress', 'done']),
        started: z.coerce.date(),
        updated: z.coerce.date(),
        summary: z.string().min(1),
        verification: z.string().min(1).optional(),
        repo: z.url().optional(),
        figures: z.array(figure).optional(),
        tags: z.array(z.string()).default([]),
        bibliography: z.string().optional(),
      })
      .superRefine((d, ctx) => {
        if (d.track !== 'software' && !d.verification)
          ctx.addIssue({ code: 'custom', path: ['verification'], message: 'every non-software project needs `verification`' });
      });
  },
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/notes', generateId: idFromPath }),
  schema: z
    .object({
      title: z.string().min(1),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      summary: z.string().min(1),
      kind: z.enum(KINDS),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
      bibliography: z.string().optional(),
      project: z.string().optional(), // project-log: the slug of the work entry, e.g. "grad-shafranov"
      paper_title: z.string().optional(),
      paper_url: z.url().optional(),
      paper_date: z.string().optional(),
    })
    .superRefine((d, ctx) => {
      if (d.kind === 'project-log' && !d.project)
        ctx.addIssue({ code: 'custom', path: ['project'], message: 'project-log notes need `project`' });
      if (d.kind === 'paper-notes')
        for (const f of ['paper_title', 'paper_url', 'paper_date'] as const)
          if (!d[f]) ctx.addIssue({ code: 'custom', path: [f], message: `paper-notes need \`${f}\`` });
    }),
});

export const collections = { work, notes };
