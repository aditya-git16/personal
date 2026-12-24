# Writing on this site

Everything you publish lives in `src/content/` (MDX) and `src/data/` (YAML). The build fails on schema
errors, broken `\eqref`s and missing project links, so a
green build means the content is consistent.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local server at http://localhost:4321/personal/ with live reload. Search is unavailable in dev. |
| `npm run build` | Static build into `dist/`, then the Pagefind search index. |
| `npm run preview` | Serve `dist/` locally (after a build), including search. |
| `npm run check` | `astro check` (types and content schemas) and ESLint. |
| `npm test` | Vitest: the Markdown pipeline. |
| `npm run new:note -- "title" --kind derivation` | Scaffold a note. Kinds: `derivation`, `project-log` (needs `--project <work-slug>`), `paper-notes`, `open-problem`, `essay`. Add `--draft` to keep it out of production. |
| `npm run new:work -- grad-shafranov "The Grad–Shafranov equation"` | Scaffold a research entry at `/research/grad-shafranov/`. |

Scaffolds are created on your machine only; they are published when you commit them. Fill in `summary`
(and `verification` for projects) before building, because the schema requires them.

## Where files go

```
src/content/notes/<slug>/index.mdx    a post → /writing/<slug>/; figures, data and refs.bib live beside it
src/content/notes/<slug>/scripts/     the Python (or other) code that generated each figure
src/content/work/<slug>/index.mdx      a research entry → /research/<slug>/
src/data/projects.yaml                 the list on /projects
private/                               git-ignored: research PDFs, plans, extracted problem lists (never published)
```

Link each figure to its generating script with the `source` field. Point it at the file in your repository
(for example `https://github.com/aditya-git16/<repo>/blob/main/scripts/fig2.py`), so every figure can be
regenerated.

## Frontmatter

**Work** (`src/content/work/…/index.mdx`):

```yaml
title: The Grad–Shafranov equation
track: plasma              # plasma | ml | nuclear | materials | combined | low-temperature | software
status: in-progress        # in-progress | done
started: 2027-01-10
updated: 2027-01-24
summary: One sentence.
verification: Solov'ev analytic solution; second-order convergence of the residual.   # required unless software
repo: https://github.com/aditya-git16/…
portfolio_figure: { src: ./flux-surfaces.svg, caption: "Flux surfaces of …", source: "https://github.com/…/fig1.py" }
figures:
  - { src: ./convergence.svg, caption: "…", source: "https://github.com/…/fig2.py" }
tags: [equilibrium]
bibliography: refs.bib     # optional, relative to this file
```

**Notes** (`src/content/notes/…/index.mdx`):

```yaml
title: Landau damping from the Vlasov–Poisson system
date: 2027-02-03
updated: 2027-02-05        # optional
summary: One sentence.
kind: derivation           # derivation | project-log | paper-notes | open-problem | essay
tags: [kinetic-theory]
draft: false               # drafts are visible in dev, excluded from production builds
bibliography: refs.bib     # optional
project: grad-shafranov     # project-log only: the slug of the work entry this log belongs to
paper_title: …             # paper-notes only (with paper_url and paper_date)
```


## Mathematics

KaTeX renders math at build time, so pages need no JavaScript for it. Write inline math as `$…$` and display
math as `$$ … $$` on their own lines.

**Numbering.** A display equation is numbered if it carries a `\label`, or if it is wrapped in `<Equation>`:

```mdx
$$
\Delta^*\psi = -\mu_0 R^2 p'(\psi) - FF'(\psi) \label{gs}
$$

<Equation id="solovev">
$$
\psi = \tfrac14 (R^2 - R_0^2)^2 + R^2 Z^2/\kappa^2
$$
</Equation>
```

**References.** Write `$\eqref{gs}$` in prose; it becomes a link reading "(1)". Inside display math,
`\eqref{gs}` becomes the number. A reference to an unknown label fails the build. (In MDX a bare `{` starts
a JavaScript expression, which is why `\eqref` goes inside `$…$`.)

## Citations

Put a BibTeX file beside the post, set `bibliography: refs.bib`, and cite with `[@key]` or `[@a; @b]`. A
numbered reference list (Vancouver style) is added at the end of the post, with citations linked to it.

## Footnotes and sidenotes

Standard footnotes (`text[^1]` … `[^1]: the note`) appear in the right margin on wide screens and as a
numbered list at the end on narrow screens and in print. For an unnumbered margin note, use `<Sidenote>`.

## Code

Fenced code blocks are highlighted at build time and get a copy button. Highlight lines with
` ```python {3,5-7} `, or with a `# [!code highlight]` comment on the line.

## Components

All components are available in every `.mdx` file without importing them.

### `<Figure src caption source? alt?>`

```mdx
import fluxSurfaces from './flux-surfaces.svg';

<Figure src={fluxSurfaces} caption="Flux surfaces of the Solov'ev equilibrium, κ = 1.6." source="https://github.com/aditya-git16/…/scripts/fig1.py" />
```

Figures are numbered automatically ("Figure 1. …"). `src` can also be a URL string. `alt` defaults to the caption.

### `<Verification against="…" result="…">`

```mdx
<Verification against="Bosch–Hale tabulated reactivities" result="max relative error 3×10⁻⁴" />
```

This uses the same style as the box at the top of every project page. Optional body text goes between
opening and closing tags.

### `<Equation id>`

Wraps one display-math block to number it (see *Mathematics*).

### `<Sidenote>`

```mdx
The sheath forms within a few Debye lengths.<Sidenote>Bohm's criterion fixes the ion speed at its edge.</Sidenote>
```

### `<Callout kind="note | warning | open-question">`

```mdx
<Callout kind="open-question">Does the closure stay stable outside the training range?</Callout>
```

### `<ConvergencePlot data slope x? y? caption?>`

This draws a log–log error-vs-resolution plot as a static SVG at build time, with the expected order as a
dashed reference line. The caption reports the observed order (least-squares fit) next to the expected one,
and a collapsible table holds the data.

```mdx
import conv from './convergence.json';        {/* [{ "x": 0.1, "error": 4.2e-3 }, …] */}
import csv from './convergence.csv?raw';      {/* two numeric columns: h, error */}

<ConvergencePlot data={conv} slope={2} x="h" y="max |Δ*ψ − RHS|" caption="Grad–Shafranov residual" />
<ConvergencePlot data={csv} slope={4} x="Δt" y="energy error" />
```

`data` accepts an array of `{ x, error }`, an array of `[x, error]` pairs, or CSV text.

### `<AsciiFigure caption? label?>`

```mdx
<AsciiFigure caption="Two-point model geometry" label="Diagram of a flux tube from upstream to target">
{`  upstream ──────────────► target
     T_u, n_u        q∥       T_t, n_t`}
</AsciiFigure>
```

### `<PdfLink href pages?>`

```mdx
<PdfLink href="/files/poster.pdf" pages={1}>thesis poster</PdfLink>
```

This renders "thesis poster (pdf, 1 pp., 240 KB)". The file must be in `public/`, and its size is read at build
time; the build fails if the file is missing. Anything in `public/` is published, so keep private documents out
of it. Research PDFs and plans live in `private/`, which is git-ignored and never deployed.

## Printing

Posts print without navigation, with footnotes as a list and references kept. Use the
browser's print dialog.

## Data files

- `src/data/projects.yaml`: title, links and `description` of each project.

The homepage text is in `src/pages/index.astro`. The thesis line on /research is in
`src/pages/research/[...path].astro`.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`: tests, checks, build, and publish to GitHub Pages
at https://aditya-git16.github.io/personal/. Set **Settings → Pages → Source** to *GitHub Actions* once.
