// Turn GFM footnotes into sidenotes on wide screens.
// Each footnote reference gets a sibling <span class="sidenote"> holding the note text.
// CSS shows the sidenotes (and hides the footnote list) only on wide screens, so at any
// width exactly one copy is visible, and assistive technology reads only that one.

function walk(node, fn, parent = null) {
  fn(node, parent);
  for (const c of node.children ?? []) walk(c, fn, node);
}

const cls = (n) => [n.properties?.className ?? []].flat();

function inlineCopy(nodes) {
  const out = [];
  for (const n of nodes) {
    if (n.type === 'text' && /^\s*\n\s*$/.test(n.value)) continue; // layout newlines only
    if (n.type === 'element' && n.properties && 'dataFootnoteBackref' in n.properties) continue;
    if (n.type === 'element' && n.tagName === 'p') {
      if (out.length) out.push({ type: 'text', value: ' ' });
      out.push(...inlineCopy(n.children));
      while (out.at(-1)?.type === 'text' && /^\s*$/.test(out.at(-1).value)) out.pop();
      const last = out.at(-1);
      if (last?.type === 'text') last.value = last.value.trimEnd();
    } else if (n.type === 'element') {
      out.push({ ...n, properties: { ...n.properties, id: undefined }, children: inlineCopy(n.children ?? []) });
    } else out.push(n);
  }
  return out;
}

export default function rehypeSidenotes() {
  return (tree) => {
    const notes = new Map();
    walk(tree, (n) => {
      if (n.type === 'element' && n.tagName === 'li' && String(n.properties?.id ?? '').startsWith('user-content-fn-')) {
        notes.set(String(n.properties.id), inlineCopy(n.children));
      }
    });
    if (!notes.size) return;
    walk(tree, (n, parent) => {
      if (n.type !== 'element' || n.tagName !== 'sup' || !parent) return;
      const a = n.children.find((c) => c.type === 'element' && c.tagName === 'a');
      const href = String(a?.properties?.href ?? '');
      if (!href.startsWith('#user-content-fn-')) return;
      const body = notes.get(href.slice(1));
      if (!body) return;
      const i = parent.children.indexOf(n);
      const label = a.children.map((c) => c.value ?? '').join('');
      parent.children.splice(i + 1, 0, {
        type: 'element',
        tagName: 'span',
        properties: { className: ['sidenote'] },
        children: [{ type: 'element', tagName: 'span', properties: { className: ['sn-num'] }, children: [{ type: 'text', value: label }] }, { type: 'text', value: ' ' }, ...body],
      });
    });
    walk(tree, (n) => {
      if (n.type === 'element' && n.tagName === 'section' && cls(n).includes('footnotes')) {
        n.properties.className = [...cls(n), 'has-sidenotes'];
      }
    });
  };
}
