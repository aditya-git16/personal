// The Markdown pipeline used by notes and work pages, checked on fixture input.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import remarkEquations from '../src/lib/markdown/remark-equations.mjs';
import rehypeSidenotes from '../src/lib/markdown/rehype-sidenotes.mjs';
import rehypeBib from '../src/lib/markdown/rehype-bib.mjs';

async function md(src: string, frontmatter: Record<string, unknown> = {}) {
  const file = { value: src, path: path.resolve('tests/fixtures/post.md'), data: { astro: { frontmatter } } };
  const out = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkEquations)
    .use(remarkRehype)
    .use(rehypeKatex)
    .use(rehypeBib)
    .use(rehypeSidenotes)
    .use(rehypeStringify)
    .process(file as never);
  return { html: String(out), fm: (out.data as { astro: { frontmatter: Record<string, unknown> } }).astro.frontmatter };
}

describe('equation numbering', () => {
  it('numbers labelled display math in order and resolves $\\eqref{}$', async () => {
    const { html, fm } = await md(
      ['$$\na = b \\label{first}\n$$', '', '$$\nc = d\n$$', '', '$$\ne = f \\label{second}\n$$', '', 'See $\\eqref{second}$ and $\\eqref{first}$.'].join('\n'),
    );
    expect(html).toContain('id="eq-first"');
    expect(html).toContain('id="eq-second"');
    expect(html).toMatch(/href="#eq-second"[^>]*>\(2\)</);
    expect(html).toMatch(/href="#eq-first"[^>]*>\(1\)</);
    expect(html).not.toContain('\\label');
    expect(fm.hasMath).toBe(true);
  });

  it('fails on an unknown reference', async () => {
    await expect(md('$\\eqref{nope}$')).rejects.toThrow(/unknown equation/);
  });

  it('fails on a duplicate label', async () => {
    await expect(md('$$\na \\label{x}\n$$\n\n$$\nb \\label{x}\n$$')).rejects.toThrow(/duplicate/);
  });

  it('counts words and reading time, and reports no math when there is none', async () => {
    const { fm } = await md(Array(460).fill('word').join(' '));
    expect(fm.words).toBe(460);
    expect(fm.minutes).toBe(2);
    expect(fm.hasMath).toBe(false);
  });
});

describe('sidenotes', () => {
  it('copies each footnote next to its reference and keeps the footnote list', async () => {
    const { html } = await md('Claim.[^a]\n\n[^a]: The note *text*.');
    expect(html).toMatch(/<span class="sidenote"><span class="sn-num">1<\/span> The note <em>text<\/em>\.<\/span>/);
    expect(html).toContain('footnotes has-sidenotes');
  });
});

describe('citations', () => {
  it('renders a numbered reference list from the post bibliography', async () => {
    const { html } = await md('As shown [@fixture2020].', { bibliography: 'refs.bib' });
    expect(html).toContain('csl-bib-body');
    expect(html).toContain('A fixture entry used only by the test suite');
    expect(html).toMatch(/href="#bib-fixture2020"/);
  });

  it('does nothing without a bibliography', async () => {
    const { html } = await md('No refs [@fixture2020].');
    expect(html).not.toContain('csl-bib-body');
  });
});
