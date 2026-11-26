---
# Internal developer/agent guide — keep out of the reader-facing search index.
search: false
---

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start VitePress dev server at http://localhost:5173
npm run build        # Production build → .vitepress/dist/
npm run build:local  # Format with Prettier, then build
npm run preview      # Serve production build locally at http://localhost:4173
npm run format       # Format all .md, .js, .ts, .json files with Prettier
npm run format:check # Check formatting without writing changes
```

No test suite exists — the `test` script is a placeholder.

## Architecture

This is a **VitePress documentation site** — all content is Markdown, and the site is statically built and deployed to Vercel on pushes to the `sourav` branch.

### Content structure

Learning modules live in numbered top-level directories (`01-foundations/`, `02-scalability/`, … `12-interview-prep/`). The pattern `NN-topic-name/` is load-bearing: `.vitepress/config.ts` uses a regex (`/^\d{2}-/`) to auto-discover these directories and generate the sidebar and nav dynamically at build time.

`07-real-world-systems/` is the one exception: its children are _subdirectories_ (one per system, e.g. `twitter-clone/`, `uber/`), each containing a `README.md`. The sidebar builder handles this directory specially and recurses one level deeper.

For every other module directory, the sidebar builder picks up `README.md` as the section overview and any additional `.md` files as sub-pages.

### Sidebar auto-generation

`.vitepress/config.ts` exports the full VitePress config wrapped in `withMermaid()`. The `getSidebar()` function:

1. Reads all `NN-*` directories sorted alphabetically.
2. For `07-real-world-systems`: lists subdirectories that contain a `README.md`.
3. For all others: if extra `.md` files exist alongside `README.md`, creates a collapsible group; otherwise adds a flat link.
4. Prepends a static "Introduction" section linking to `/` and `/README`.

Adding a new module is as simple as creating a new `NN-topic/README.md` directory — the sidebar updates automatically on next build.

### Key dependencies

| Package                    | Role                                  |
| -------------------------- | ------------------------------------- |
| `vitepress`                | Static site generator & dev server    |
| `vitepress-plugin-mermaid` | Mermaid diagram rendering in Markdown |
| `markdown-it-mathjax3`     | LaTeX math rendering                  |
| `prettier`                 | Markdown/TS/JSON formatter            |

### Deployment

- **Branch**: `sourav` triggers Vercel deployment automatically.
- **Build output**: `.vitepress/dist/` — do not commit this directory.
- **`cleanUrls: true`** is set, so links omit `.html` extensions.
- Mermaid and its plugin are excluded from Vite's `optimizeDeps` to prevent bundling issues; they load lazily per page.

## Content conventions

- All diagrams use [Mermaid](https://mermaid.js.org/) fenced code blocks (` ```mermaid `).
- Prettier config (`.prettierrc`): 2-space indent, double quotes, semicolons, `proseWrap: "preserve"`.
- Run `npm run format` before committing Markdown changes to keep diffs clean.
- Commit messages follow conventional commits: `feat:`, `docs:`, `fix:`, etc.
