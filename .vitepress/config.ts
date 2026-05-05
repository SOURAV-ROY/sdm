import { defineConfig } from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";
import mathjax3 from "markdown-it-mathjax3";
import fs from "node:fs";
import path from "node:path";

function toDisplayName(dirName: string): string {
  return dirName
    .replace(/^\d{2}-/, "")
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getSidebar() {
  const sidebar: any[] = [];
  const rootDir = path.resolve(__dirname, "../");
  const dirs = fs
    .readdirSync(rootDir)
    .filter((f) => fs.statSync(path.join(rootDir, f)).isDirectory())
    .filter((f) => /^\d{2}-/.test(f))
    .sort();

  for (const dir of dirs) {
    const fullPath = path.join(rootDir, dir);
    const readmePath = path.join(fullPath, "README.md");

    if (dir === "07-real-world-systems") {
      const subdirs = fs
        .readdirSync(fullPath)
        .filter((f) => fs.statSync(path.join(fullPath, f)).isDirectory())
        .filter((f) => fs.existsSync(path.join(fullPath, f, "README.md")))
        .sort();
      const items = subdirs.map((subdir) => ({
        text: toDisplayName(subdir),
        link: `/07-real-world-systems/${subdir}/README`,
      }));
      sidebar.push({
        text: "Real World Systems",
        collapsed: true,
        items,
      });
    } else if (fs.existsSync(readmePath)) {
      // Check for additional .md files in the directory (besides README.md)
      const extraPages = fs
        .readdirSync(fullPath)
        .filter((f) => f.endsWith(".md") && f !== "README.md")
        .sort();

      if (extraPages.length > 0) {
        // Build a collapsible group with README + sub-pages
        const items = [
          { text: "Overview", link: `/${dir}/README` },
          ...extraPages.map((f) => ({
            text: toDisplayName(f.replace(/\.md$/, "")),
            link: `/${dir}/${f.replace(/\.md$/, "")}`,
          })),
        ];
        sidebar.push({
          text: toDisplayName(dir),
          collapsed: true,
          items,
        });
      } else {
        sidebar.push({
          text: toDisplayName(dir),
          link: `/${dir}/README`,
        });
      }
    }
  }

  const introductionItems: any[] = [
    { text: "Getting Started", link: "/" },
    { text: "Overview", link: "/README" },
  ];

  return [
    {
      text: "Introduction",
      items: introductionItems,
    },
    {
      text: "Modules",
      items: sidebar,
    },
  ];
}

function getDocsNavItems() {
  const rootDir = path.resolve(__dirname, "../");
  const dirs = fs
    .readdirSync(rootDir)
    .filter((f) => fs.statSync(path.join(rootDir, f)).isDirectory())
    .filter((f) => /^\d{2}-/.test(f))
    .sort();

  const items: { text: string; link: string }[] = [];
  for (const dir of dirs) {
    const fullPath = path.join(rootDir, dir);
    if (dir === "07-real-world-systems") {
      const subdirs = fs
        .readdirSync(fullPath)
        .filter((f) => fs.statSync(path.join(fullPath, f)).isDirectory())
        .filter((f) => fs.existsSync(path.join(fullPath, f, "README.md")))
        .sort();
      for (const subdir of subdirs) {
        items.push({
          text: toDisplayName(subdir),
          link: `/07-real-world-systems/${subdir}/README`,
        });
      }
    } else {
      const readmePath = path.join(fullPath, "README.md");
      if (fs.existsSync(readmePath)) {
        items.push({
          text: toDisplayName(dir),
          link: `/${dir}/README`,
        });
      }
    }
  }
  return items;
}

export default withMermaid(
  defineConfig({
    cleanUrls: true,
    title: "System Design Mastery",
    description: "Enterprise level documentation for System Design Mastery",
    head: [["link", { rel: "icon", href: "/logo.png" }]],
    ignoreDeadLinks: true,
    markdown: {
      config: (md) => {
        md.use(mathjax3);
      },
    },
    themeConfig: {
      logo: "/logo.png",
      nav: [
        { text: "Home", link: "/" },
        { text: "Docs", items: getDocsNavItems() },
        { text: "Roadmap", link: "/roadmap" },
      ],
      sidebar: getSidebar(),
      socialLinks: [
        { icon: "github", link: "https://github.com/SOURAV-ROY/sdm" },
      ],
      footer: {
        message: "Released under the ISC License.",
        copyright: "Copyright © 2026-present SOURAV ROY",
      },
      search: {
        provider: "local",
      },
      outline: "deep",
    },
    mermaid: {
      // mermaid config
    },
    vite: {
      build: {
        chunkSizeWarningLimit: 2000,
      },
    },
  })
);
