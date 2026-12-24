// A quiet Shiki theme matching the site palette.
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

export const lightTheme = theme('site-light', 'light', {
  bg: '#f6f6f6',
  fg: '#222222',
  muted: '#666666',
  kw: '#1549a1',
  str: '#1c6b3a',
  num: '#8a4b08',
  fn: '#222222',
  punct: '#555555',
});
