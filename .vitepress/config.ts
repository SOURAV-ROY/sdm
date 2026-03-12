import { defineConfig } from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";
import fs from "fs";
import path from "path";

function getSidebar() {
  const sidebar: any[] = [];
  const rootDir = path.resolve(__dirname, "../");
  const dirs = fs
    .readdirSync(rootDir)
    .filter((f) => fs.statSync(path.join(rootDir, f)).isDirectory())
    .filter((f) => /^\d{2}-/.test(f)) // Match directories like 01-foundations, 02-scalability
    .sort();

  for (const dir of dirs) {
    const fullPath = path.join(rootDir, dir);
    const readmePath = path.join(fullPath, "README.md");

    if (fs.existsSync(readmePath)) {
      const displayName = dir
        .replace(/^\d{2}-/, "")
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      sidebar.push({
        text: displayName,
        link: `/${dir}/README`,
      });
    }
  }

  return [
    {
      text: "Introduction",
      items: [{ text: "Getting Started", link: "/" }],
    },
    {
      text: "Modules",
      items: sidebar,
    },
  ];
}

export default withMermaid(
  defineConfig({
    title: "System Design Mastery",
    description: "Enterprise level documentation for System Design Mastery",
    ignoreDeadLinks: true,
    themeConfig: {
      nav: [
        { text: "Home", link: "/" },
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
