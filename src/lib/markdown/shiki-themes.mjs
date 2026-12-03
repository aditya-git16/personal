// Muted Shiki themes matching the site palette. Comments are quiet, keywords carry weight,
// literals take a faint tint of the plasma accent.
const theme = (name, type, c) => ({
  name,
  type,
  colors: { 'editor.background': c.bg, 'editor.foreground': c.fg },
  tokenColors: [
    { settings: { foreground: c.fg } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.muted, fontStyle: 'italic' } },
    { scope: ['keyword', 'storage', 'storage.type', 'keyword.control', 'keyword.operator.new'], settings: { foreground: c.kw } },
    { scope: ['string', 'string.quoted', 'markup.inline.raw'], settings: { foreground: c.str } },
    { scope: ['constant.numeric', 'constant.language', 'constant.character', 'support.constant'], settings: { foreground: c.num } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: c.fn } },
    { scope: ['entity.name.type', 'support.type', 'support.class', 'entity.name.class'], settings: { foreground: c.fn } },
    { scope: ['punctuation', 'meta.brace', 'keyword.operator'], settings: { foreground: c.punct } },
  ],
});

export const darkTheme = theme('notebook-dark', 'dark', {
  bg: '#101116',
  fg: '#d8d6cf',
  muted: '#8a887f',
  kw: '#ece9e0',
  str: '#9ad7dd',
  num: '#e3a3d6',
  fn: '#c9c6bc',
  punct: '#a19e95',
});

export const lightTheme = theme('notebook-light', 'light', {
  bg: '#ece8de',
  fg: '#1b1b1b',
  muted: '#5f5d57',
  kw: '#000000',
  str: '#14606a',
  num: '#8f1a76',
  fn: '#2b2b2b',
  punct: '#4a4843',
});
