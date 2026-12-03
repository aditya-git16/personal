// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { transformerMetaHighlight, transformerNotationHighlight } from '@shikijs/transformers';
import remarkEquations from './src/lib/markdown/remark-equations.mjs';
import rehypeSidenotes from './src/lib/markdown/rehype-sidenotes.mjs';
import rehypeBib from './src/lib/markdown/rehype-bib.mjs';
import { darkTheme, lightTheme } from './src/lib/markdown/shiki-themes.mjs';

const f = (/** @type {string} */ name) => `./src/assets/fonts/${name}.woff2`;

export default defineConfig({
  site: 'https://aditya-git16.github.io',
  base: '/personal',
  trailingSlash: 'ignore',
  output: 'static',
  integrations: [mdx(), sitemap()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath, remarkEquations],
      rehypePlugins: [[rehypeKatex, { strict: 'ignore', output: 'htmlAndMathml' }], rehypeBib, rehypeSidenotes],
    }),
    shikiConfig: {
      themes: { light: lightTheme, dark: darkTheme },
      defaultColor: false,
      wrap: false,
      transformers: [transformerMetaHighlight(), transformerNotationHighlight()],
    },
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'JetBrains Mono',
      cssVariable: '--font-mono',
      fallbacks: ['ui-monospace', 'monospace'],
      options: {
        variants: [
          { src: [f('jetbrains-mono-latin-400-normal')], weight: 400, style: 'normal' },
          { src: [f('jetbrains-mono-latin-700-normal')], weight: 700, style: 'normal' },
          {
            src: [f('jetbrains-mono-greek-400-normal')],
            weight: 400,
            style: 'normal',
            unicodeRange: ['U+0370-03FF'],
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Newsreader',
      cssVariable: '--font-serif',
      fallbacks: ['Georgia', 'serif'],
      options: {
        variants: [
          { src: [f('newsreader-latin-400-normal')], weight: 400, style: 'normal' },
          { src: [f('newsreader-latin-400-italic')], weight: 400, style: 'italic' },
          { src: [f('newsreader-latin-600-normal')], weight: 600, style: 'normal' },
        ],
      },
    },
  ],
});
