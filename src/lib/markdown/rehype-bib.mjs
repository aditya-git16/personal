// Per-post BibTeX: if a page's frontmatter has `bibliography: refs.bib`, cite with [@key]
// and an ordered (Vancouver, numeric) reference list is appended to the page.
// The .bib path is relative to the post file.
import path from 'node:path';
import rehypeCitation from 'rehype-citation';

export default function rehypeBib() {
  // rehype-citation is a unified attacher and expects the processor as `this`.
  // eslint-disable-next-line @typescript-eslint/no-this-alias
  const processor = this;
  return async (tree, file) => {
    const bib = file.data.astro?.frontmatter?.bibliography;
    if (!bib || !file.path) return;
    const transform = rehypeCitation.call(processor, {
      bibliography: bib,
      path: path.dirname(file.path),
      csl: 'vancouver',
      linkCitations: true,
    });
    await transform(tree, file);
  };
}
