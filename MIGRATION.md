# Migration: static HTML site → Astro research notebook

Audit date: 2026-12-03 (repo at commit `4cd7f67`).

## What exists

| Path | What it is |
|---|---|
| `index.html` | Single hand-written page (inline CSS, "kami" parchment/ink-blue style). Hero "Aditya Anand: Applied machine learning in energy sciences.", GitHub + email links, a "Logs & notes" list of two posts. Most of the inline CSS (gallery, pricing, FAQ, metrics) is unused template styling. |
| `styles.css` | Stylesheet used by the two posts. |
| `posts/first-log.html` | Post "First log", dated 2026-06-27. |
| `posts/hello-world.html` | Post "Hello world", dated 2026-06-27. |
| `assets/ascii-text-art.png` | 9 KB image; not referenced by any current page. |
| `papers/*.pdf` | 5 untracked PDFs (the research documents). |

- **Framework:** none (plain HTML/CSS, no build step, no `package.json`).
- **Deployment config:** none in the repo (no `.github/workflows`, no `CNAME`, no `vercel.json`). The site is live on **Vercel** at `https://personal-home-tan.vercel.app/` (set up through the Vercel dashboard). The canonical URL in `index.html`, `https://aditya-git16.github.io/personal/`, returns 404.
- **Domain:** no custom domain configured.
- **Content the brief expected but that is not in the repo:** `cancer-lab`, `ProjectBrailleMary`, hackathon write-ups, Rust/zkVM/exchange projects. None of these exist here, so the `software` track starts empty and stays hidden until entries are added (no entries will be invented).

## What will be kept

| Old | New |
|---|---|
| `papers/Fusion_Computation_ML_Roadmap_with_Foundations (1).pdf` | `private/papers/fusion-computation-ml-roadmap.pdf` |
| `papers/Plasma_Theory_Complete_Programme.pdf` | `private/papers/plasma-theory-programme.pdf` |
| `papers/Three_Core_Open_Problems_Fusion.pdf` | `private/papers/three-open-problems-fusion.pdf` |
| `papers/Three_Core_Open_Problems.pdf` | `private/papers/three-open-problems-plasma.pdf` |
| `papers/Plasma_ML_Materials_Roadmap_with_Foundations.pdf` | `private/papers/plasma-materials-ml-roadmap.pdf` |

Only one copy of the fusion roadmap PDF is in the repo, so there is no duplicate to drop.

Decisions (2026-12-04):
- The PDFs are **not published**. They live in `private/papers/`, which is git-ignored, so they are neither
  deployed nor pushed to the public GitHub repository. There is no `/papers` page.
- There is **no public roadmap or open-problems page**. The programme data and the extracted problem list are
  kept locally in `private/roadmap/`.
- The two old posts ("First log", "Hello world") are **removed**; notes start empty. Their old URLs are not
  redirected.

## What will be removed (needs your OK)

- `index.html`: replaced by the Astro homepage. Its one tagline ("Applied machine learning in energy sciences.") is superseded by the intro line in the brief.
- `styles.css`: replaced by `src/styles/`.
- `posts/*.html`: removed (decision 2026-12-04: notes start from scratch).
- `assets/ascii-text-art.png`: unreferenced; delete, or keep under `public/` if you want it.
- `papers/`: the PDFs are renamed and moved to the git-ignored `private/papers/` (see above).

All of it stays in git history.

## URL changes and redirects

Decision (2026-12-04): the site moves from Vercel to **GitHub Pages** at `https://aditya-git16.github.io/personal/` (project site, base path `/personal/`).

| Old URL | New URL | Redirect |
|---|---|---|
| `/personal/` and `/personal/index.html` | `/personal/` | not needed (same path) |

**Vercel:** once GitHub Pages is live, either delete the Vercel project or leave it serving the old build. Vercel will keep auto-deploying `main` unless the project is disconnected, and the new build (base `/personal/`) would break there. Disconnecting is a dashboard action for you; nothing in this repo controls it.

## Stack decision

There is no existing framework to keep (plain HTML), so the site is rebuilt on **Astro (static) + MDX + Zod content collections**, as the brief asks. It deploys to **GitHub Pages via a GitHub Actions workflow** (`.github/workflows/deploy.yml`, which builds and then runs Pagefind). In the repo settings, Pages → Source must be set to "GitHub Actions" once.

If you add a custom domain, `site`/`base` in `astro.config.mjs` change from `https://aditya-git16.github.io` + `/personal` to the domain with base `/`, and a `public/CNAME` is added.
