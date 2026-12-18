import { defineConfig } from "vitepress";
import { MermaidMarkdown } from "vitepress-plugin-mermaid";
import mathjax3 from "markdown-it-mathjax3";
import fs from "node:fs";
import path from "node:path";
import {
  processSearchTerm,
  tokenizeWithSynonyms,
} from "./theme/composables/useSearch";
import {
  extractCodeLanguage,
  injectCodeCopyButton,
} from "./theme/composables/useCodeCopy";
import { injectDiagramDescription } from "./theme/composables/useDiagramA11y";
import { renderPicture } from "../scripts/image-utils.mjs";
import { VitePWA } from "vite-plugin-pwa";
import { buildPwaOptions } from "../scripts/pwa-config";
import { createCriticalCssTransformHtml } from "../scripts/critical-css.mjs";
import {
  MERMAID_OPTIMIZE_DEPS,
  MERMAID_RESOLVE_ALIASES,
  createMermaidVirtualConfigPlugin,
} from "../scripts/mermaid-vite-plugin.mjs";
import { renderSearchableHtml } from "../scripts/search-render.mjs";

// Task 4.1.3 — generated modern image variants live alongside their PNGs in
// public/. Only wrap a Markdown image when its AVIF variant actually exists.
const PUBLIC_DIR = path.resolve(__dirname, "../public");
const hasAvifVariant = (url: string): boolean =>
  fs.existsSync(path.join(PUBLIC_DIR, path.basename(url)));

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

export default defineConfig({
  cleanUrls: true,
  // Task 4.1.8 — keep VitePress' default IntersectionObserver-based link
  // prefetch enabled; the theme adds hover prefetch for the next/prev pager.
  router: { prefetchLinks: true },
  title: "System Design Mastery",
  description: "Enterprise level documentation for System Design Mastery",
  head: [
    // Task 4.1.3 — pre-generated WebP variant (92% smaller than the PNG).
    ["link", { rel: "icon", href: "/logo-hero-192.webp" }],
    // Task 4.1.5 — vite-plugin-pwa generates this manifest at build time.
    ["link", { rel: "manifest", href: "/manifest.webmanifest" }],
    ["meta", { name: "theme-color", content: "#03694b" }],
  ],
  ignoreDeadLinks: true,
  // Task 4.1.6 — inline above-the-fold CSS in every rendered page and load
  // the full theme stylesheet without blocking first paint. This runs as a
  // VitePress build hook, so dev mode is unaffected.
  transformHtml: createCriticalCssTransformHtml(),
  markdown: {
    config: (md) => {
      // Task 4.1.7 — keep the plugin's fence renderer but NOT its app-entry
      // transform (which statically imported Mermaid.vue and preloaded the
      // whole engine on every page). The real component is registered lazily
      // by the theme and imported on first-diagram intersection.
      MermaidMarkdown(md, { class: "mermaid" });
      // markdown-it-mathjax3's PluginSimple type targets @types/markdown-it,
      // which conflicts with VitePress' bundled markdown-it v14 typings.
      md.use(mathjax3 as unknown as Parameters<typeof md.use>[0]);

      // Task 4.1.3 — serve AVIF/WebP from Markdown images with PNG fallback.
      const defaultImage = md.renderer.rules.image;
      if (defaultImage) {
        md.renderer.rules.image = (tokens, idx, options, env, self) => {
          const html = defaultImage(tokens, idx, options, env, self);
          const src = tokens[idx].attrGet("src") ?? "";
          return renderPicture(html, src, hasAvifVariant);
        };
      }

      // Task 3.1.7 — upgrade VitePress' bare, hover-only copy button to an
      // accessible <CodeCopyButton> for js/ts/py/go code blocks. This hook
      // runs after VitePress' preWrapperPlugin, so the default fence rule
      // already produced the language wrapper + built-in button.
      const defaultFence = md.renderer.rules.fence;
      if (defaultFence) {
        md.renderer.rules.fence = (tokens, idx, options, env, self) => {
          const html = defaultFence(tokens, idx, options, env, self);
          const token = tokens[idx];
          const lang = extractCodeLanguage(token.info);

          // Task 3.3.4 — Mermaid diagrams get a hidden plain-text description.
          if (lang === "mermaid") {
            return injectDiagramDescription(html, token.content, "Diagram");
          }
          return injectCodeCopyButton(html, token.content, lang);
        };
      }
    },
  },
  themeConfig: {
    logo: "/logo-hero-192.webp",
    nav: [
      { text: "Home", link: "/" },
      { text: "Docs", items: getDocsNavItems() },
      { text: "Roadmap", link: "/roadmap" },
      { text: "Profile", link: "/profile" },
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
      options: {
        // Strip hidden diagram a11y text, MathJax SVGs, and HTML entities so
        // the serialized index stays well under Rollup's 2000 kB chunk limit.
        _render: renderSearchableHtml,
        // Task 3.1.6 — synonym-aware local search. Both hooks are applied by
        // MiniSearch at index time AND query time, so a query for "consistent
        // hashing" expands to "consistent hash" / "consistent hash ring".
        // The functions are self-contained by construction because VitePress
        // serializes config functions via toString()/new Function for the client.
        miniSearch: {
          options: {
            tokenize: tokenizeWithSynonyms,
            processTerm: processSearchTerm,
          },
          searchOptions: {
            boost: { title: 6, titles: 2, text: 1 },
            fuzzy: 0.2,
            prefix: true,
          },
        },
      },
    },
    outline: "deep",
  },
  vite: {
    // Task 4.1.7 — supply the virtual config module Mermaid.vue imports,
    // without the plugin wrapper's static renderer import in the app entry.
    plugins: [
      createMermaidVirtualConfigPlugin(),
      VitePWA(buildPwaOptions(path.resolve(__dirname, ".."))),
    ],
    resolve: {
      alias: { ...MERMAID_RESOLVE_ALIASES },
    },
    build: {
      // Raise limit — mermaid is large but loaded lazily per page
      chunkSizeWarningLimit: 2000,
      // esbuild is faster than terser and produces similar output sizes
      minify: "esbuild",
      // Split CSS per chunk — reduces initial CSS payload on first load
      cssCodeSplit: true,
      // Skip gzip size reporting — saves CI time on large sites
      reportCompressedSize: false,
      sourcemap: false,
      // NOTE: We intentionally do NOT set rollupOptions.output.entryFileNames
      // or manualChunks here. VitePress uses a two-pass SSR+CSR build and
      // looks for `.vitepress/.temp/app.js` by exact name — any renaming
      // or chunk re-routing breaks the server-side rendering step.
      // VitePress already generates content-hashed asset filenames by default.
      rollupOptions: {
        onwarn(warning, warn) {
          // @mermaid-js/core ships a doc comment that mentions `@__PURE__`
          // in a position Rollup can't use as an annotation. The comment is
          // stripped harmlessly — silence only this known-benign warning.
          if (
            typeof warning.message === "string" &&
            warning.message.includes("annotation that Rollup cannot interpret")
          ) {
            return;
          }
          warn(warning);
        },
      },
    },
    // Pre-bundle Vue for faster dev server cold starts.
    // `fastdom` (+ its promised extension) is a CJS/UMD transitive dep that
    // mermaid v11 imports from its lazy chunk. Because `mermaid` itself is
    // excluded below, Vite would otherwise serve fastdom raw and the browser
    // throws "does not provide an export named 'default'", leaving every
    // diagram stuck on its loading placeholder in dev.
    optimizeDeps: {
      include: [
        "vue",
        "fastdom",
        "fastdom/extensions/fastdom-promised.js",
        ...MERMAID_OPTIMIZE_DEPS,
      ],
      exclude: ["mermaid", "vitepress-plugin-mermaid"],
    },
  },
});
