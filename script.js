const posts = [
  {
    date: "2026-06-27",
    title: "First log",
    excerpt:
      "A small place for writing notes, shipping updates, and keeping a public trail.",
    href: "#",
  },
  {
    date: "2026-06-20",
    title: "Why plain files still feel good",
    excerpt:
      "Static HTML, CSS, and a tiny bit of JS are enough for a personal corner of the web.",
    href: "#",
  },
  {
    date: "2026-06-12",
    title: "Project notes: terminal UI experiments",
    excerpt:
      "Keeping interfaces quiet, readable, and fast without losing personality.",
    href: "#",
  },
];

const projects = [
  {
    name: "ascii-site",
    description: "This personal website. Minimal, editable, and deployment ready.",
    href: "#",
    tags: ["html", "css", "static"],
  },
  {
    name: "tiny-tools",
    description: "Small scripts and utilities that do one thing without ceremony.",
    href: "#",
    tags: ["cli", "automation"],
  },
  {
    name: "lab-notes",
    description: "A running notebook for experiments, references, and rough ideas.",
    href: "#",
    tags: ["writing", "notes"],
  },
];

function renderPosts() {
  const list = document.querySelector("#post-list");

  list.innerHTML = posts
    .map(
      (post) => `
        <article class="post">
          <time class="meta" datetime="${post.date}">${post.date}</time>
          <div>
            <h3><a href="${post.href}">${post.title}</a></h3>
            <p>${post.excerpt}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderProjects() {
  const list = document.querySelector("#project-list");

  list.innerHTML = projects
    .map(
      (project) => `
        <article class="project">
          <h3><a href="${project.href}">${project.name}</a></h3>
          <p>${project.description}</p>
          <div class="tags">
            ${project.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}
          </div>
        </article>
      `,
    )
    .join("");
}

document.querySelector("#year").textContent = new Date().getFullYear();
renderPosts();
renderProjects();
