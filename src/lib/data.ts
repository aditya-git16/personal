// Build-time loaders for src/data/*.yaml, validated with Zod. A schema error fails the build.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'astro/zod';

const read = <T>(file: string, schema: z.ZodType<T>): T => {
  const full = path.resolve(process.cwd(), 'src/data', file);
  const res = schema.safeParse(parse(fs.readFileSync(full, 'utf8')));
  if (!res.success) throw new Error(`src/data/${file}: ${z.prettifyError(res.error)}`);
  return res.data;
};

export const projects = read(
  'projects.yaml',
  z.array(
    z.object({
      title: z.string().min(1),
      url: z.url(),
      repo: z.url().optional(),
      docs: z.url().optional(),
      link: z.string().min(1).default('Open the simulation'),
      description: z.string().min(1),
    }),
  ),
);
