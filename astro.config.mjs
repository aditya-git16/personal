// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { transformerMetaHighlight, transformerNotationHighlight } from '@shikijs/transformers';
import remarkEquations from './src/lib/markdown/remark-equations.mjs';
import rehypeSidenotes from './src/lib/markdown/rehype-sidenotes.mjs';
import rehypeBib from './src/lib/markdown/rehype-bib.mjs';
import { lightTheme } from './src/lib/markdown/shiki-themes.mjs';

export default defineConfig({
  site: 'https://aditya-git16.github.io',
  base: '/personal',
  trailingSlash: 'ignore',
  output: 'static',
  redirects: { '/about': '/personal/' }, // merged into the homepage
  integrations: [mdx(), sitemap()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath, remarkEquations],
      rehypePlugins: [[rehypeKatex, { strict: 'ignore', output: 'htmlAndMathml' }], rehypeBib, rehypeSidenotes],
    }),
    shikiConfig: {
      theme: lightTheme,
      wrap: false,
      transformers: [transformerMetaHighlight(), transformerNotationHighlight()],
    },
  },
});
