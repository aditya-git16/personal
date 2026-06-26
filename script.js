document.querySelector("#year").textContent = new Date().getFullYear();

function cleanTitle(title) {
  return title.replace(/_$/, "").trim();
}

function fallbackPost(url) {
  return {
    date: "2026-06-27",
    excerpt: "Open the post to read it.",
    title: "hello world",
    url,
  };
}

async function loadPost(url) {
  try {
    const response = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return fallbackPost(url);

    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const title = cleanTitle(doc.querySelector("h1")?.textContent || "untitled");
    const time = doc.querySelector("time");
    const bodyParagraph =
      doc.querySelector(".article p:not(.article-end)") ||
      doc.querySelector(".article p");

    return {
      date: time?.getAttribute("datetime") || time?.textContent?.trim() || "",
      excerpt: bodyParagraph?.textContent?.trim() || "Open the post to read it.",
      title,
      url,
    };
  } catch {
    return fallbackPost(url);
  }
}

async function renderPostList() {
  const list = document.querySelector("#post-list");
  if (!list) return;
  if (!window.fetch || !window.DOMParser) return;

  const urls = list.dataset.posts
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);

  const posts = await Promise.all(urls.map(loadPost));
  list.innerHTML = posts
    .map(
      (post) => `
        <article class="post">
          <time class="meta" datetime="${post.date}">${post.date}</time>
          <div>
            <h3><a href="${post.url}">${post.title}</a></h3>
            <p>${post.excerpt}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

renderPostList();

// ASCII galaxy.
(function () {
  const el = document.getElementById("galaxy");
  if (!el) return;

  const COLS = 52;
  const ROWS = 24;
  const ARMS = 3;
  const TWIST = 3.1;
  const NOISE = 0.2;
  const SPEED = 0.00035;
  const GRAD = " .:-=+*#%@";
  const STAR_COUNT = 520;
  const FRAME_MS = 70;

  const cx = (COLS - 1) / 2;
  const cy = (ROWS - 1) / 2;
  const rx = COLS * 0.44;
  const ry = ROWS * 0.38;

  function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967295;
    };
  }

  const rand = makeRng(0xc0ffee42);

  const stars = Array.from({ length: STAR_COUNT }, (_, i) => ({
    r: Math.sqrt(rand()),
    arm: ((i % ARMS) / ARMS) * Math.PI * 2,
    scatter: (rand() - 0.5) * Math.PI * 2 * NOISE,
    bright: 0.28 + rand() * 0.58,
    phase: rand() * Math.PI * 2,
    twinkle: 0.15 + rand() * 0.42,
  }));

  function frame(t) {
    const spin = t * SPEED;
    const grid = Array.from({ length: ROWS }, () => new Float32Array(COLS));

    for (const s of stars) {
      const a = spin + s.arm + s.r * TWIST + s.scatter;
      const px = cx + Math.cos(a) * s.r * rx;
      const py = cy + Math.sin(a) * s.r * ry;
      const x = Math.round(px);
      const y = Math.round(py);
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue;

      const falloff = Math.max(0, 1 - s.r * 0.55);
      const twinkFactor = 1 + s.twinkle * Math.sin(t * 0.0018 + s.phase);
      const contribution = s.bright * twinkFactor * (0.35 + falloff * 0.65);

      grid[y][x] = Math.min(1, grid[y][x] + contribution);
    }

    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const gx = Math.round(cx) + dx;
        const gy = Math.round(cy) + dy;
        if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) continue;
        const d = Math.sqrt(dx * dx * 0.25 + dy * dy);
        if (d <= 2.5) {
          grid[gy][gx] = Math.min(1, grid[gy][gx] + 0.95 * (1 - d / 2.5));
        }
      }
    }

    return grid
      .map((row) =>
        Array.from(row, (v) => GRAD[Math.round(v * (GRAD.length - 1))]).join(""),
      )
      .join("\n");
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = frame(1200);
    return;
  }

  let last = 0;
  function tick(t) {
    if (t - last >= FRAME_MS) {
      el.textContent = frame(t);
      last = t;
    }
    requestAnimationFrame(tick);
  }

  el.textContent = frame(0);
  requestAnimationFrame(tick);
})();
