// Equation numbering and cross-references for Markdown/MDX.
//
//  - Display math containing \label{name}, or wrapped in <Equation id="name">, is numbered
//    in document order: \tag{n} is added and the block gets the anchor id "eq-name".
//  - Inline math that is exactly $\eqref{name}$ (or $\ref{name}$) becomes a link "(n)".
//  - \eqref{name} inside display math is replaced by the number, e.g. "(2)".
//  - Unknown references fail the build.
//
// Also records `hasMath`, `words` and `minutes` in the page's remark frontmatter.

const LABEL = /\\label\{([^}]+)\}/;
const REF_ONLY = /^\s*\\(eq)?ref\{([^}]+)\}\s*$/;
const REF_ANY = /\\(eq)?ref\{([^}]+)\}/g;

function walk(node, fn, parent = null, index = 0) {
  if (fn(node, parent, index) === false) return;
  const kids = node.children;
  if (!kids) return;
  for (let i = 0; i < kids.length; i++) walk(kids[i], fn, node, i);
}

/** remark-math caches the TeX in data.hChildren; keep it in sync with node.value. */
function setMath(node, value) {
  node.value = value;
  const code = node.data?.hChildren?.[0];
  if (code?.children?.[0]?.type === 'text') code.children[0].value = value;
  else if (node.data?.hChildren?.[0]?.type === 'text') node.data.hChildren[0].value = value;
}

function jsxAttr(node, name) {
  const a = (node.attributes ?? []).find((x) => x.type === 'mdxJsxAttribute' && x.name === name);
  return typeof a?.value === 'string' ? a.value : undefined;
}

export default function remarkEquations() {
  return (tree, file) => {
    const numbers = new Map();
    let n = 0;
    let hasMath = false;
    let words = 0;
    const where = file.path ?? 'this file';

    // pass 1: number labelled equations
    walk(tree, (node, parent, index) => {
      if (node.type === 'text') words += node.value.split(/\s+/).filter(Boolean).length;
      if (node.type === 'inlineMath') hasMath = true;
      if (node.type === 'mdxJsxFlowElement' && node.name === 'Equation') {
        const id = jsxAttr(node, 'id');
        if (!id) throw new Error(`<Equation> without an id in ${where}`);
        let math;
        walk(node, (c) => {
          if (c.type === 'math' && !math) math = c;
        });
        if (!math) throw new Error(`<Equation id="${id}"> has no display math in ${where}`);
        if (numbers.has(id)) throw new Error(`duplicate equation id "${id}" in ${where}`);
        numbers.set(id, ++n);
        setMath(math, `${math.value.replace(LABEL, '')} \\tag{${n}}`);
        math.numbered = true;
        hasMath = true;
        return false;
      }
      if (node.type === 'math') {
        hasMath = true;
        const m = LABEL.exec(node.value);
        if (!m || node.numbered) return;
        const id = m[1].trim();
        if (numbers.has(id)) throw new Error(`duplicate equation label "${id}" in ${where}`);
        numbers.set(id, ++n);
        setMath(node, `${node.value.replace(LABEL, '')} \\tag{${n}}`);
        parent.children[index] = {
          type: 'equationBlock',
          data: { hName: 'div', hProperties: { id: `eq-${id}`, className: ['eq'] } },
          children: [node],
        };
      }
    });

    const num = (id) => {
      const k = numbers.get(id.trim());
      if (!k) throw new Error(`\\eqref{${id}} refers to an unknown equation in ${where}`);
      return k;
    };

    // pass 2: resolve references
    walk(tree, (node, parent, index) => {
      if (node.type === 'inlineMath') {
        const m = REF_ONLY.exec(node.value);
        if (!m) return;
        const id = m[2].trim();
        parent.children[index] = {
          type: 'link',
          url: `#eq-${id}`,
          data: { hProperties: { className: ['eqref'] } },
          children: [{ type: 'text', value: m[1] ? `(${num(id)})` : String(num(id)) }],
        };
      } else if (node.type === 'math') {
        if (REF_ANY.test(node.value))
          setMath(node, node.value.replace(REF_ANY, (_, eq, id) => (eq ? `\\text{(${num(id)})}` : `\\text{${num(id)}}`)));
        REF_ANY.lastIndex = 0;
      }
    });

    const fm = (file.data.astro ??= {}).frontmatter ??= {};
    fm.hasMath = hasMath;
    fm.words = words;
    fm.minutes = Math.max(1, Math.round(words / 230));
  };
}
