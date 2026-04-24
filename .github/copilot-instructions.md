# Workspace Instructions for System Design Mastery

## Purpose

This workspace is a VitePress documentation site for a system design learning guide. The repo is content-centric: most changes are Markdown content, navigation configuration, and site build settings.

## Repository overview

- `index.md` is the VitePress home page.
- `README.md` is the root overview and repo landing documentation.
- `01-foundations/` through `10-monitoring/` are numbered module directories.
- `07-real-world-systems/` contains sub-project folders like `url-shortener/`, `twitter-clone/`, and `uber/`.
- `.vitepress/config.ts` generates the site sidebar/nav and is the main build configuration.
- `package.json` defines the dev scripts and dependencies.

## Key commands

- `npm run dev` — start the local VitePress development server
- `npm run build` — build the static site
- `npm run preview` — preview the built site locally
- `npm run format` — format Markdown/JS/TS/JSON with Prettier
- `npm run format:check` — check formatting without writing changes

## What to do first

1. Read `README.md` and `.vitepress/config.ts` before editing content or navigation.
2. Preserve the `NN-title` folder naming convention for numbered sections.
3. For new content under a module, add a Markdown file in the matching directory and keep section titles consistent.
4. For `07-real-world-systems/`, add new system pages as subdirectories with their own `README.md` when appropriate.

## Agent guidance

- Prefer editing or extending Markdown documentation, not rewriting the entire site structure.
- When asked to add examples or explain concepts, keep the response focused on system design and avoid adding unrelated engineering tutorials.
- If the user requests site-level changes, mention that `.vitepress/config.ts` controls navigation and uses the folder structure to build the sidebar automatically.
- Do not assume there is a test suite; the repository only includes documentation build scripts.

## Content style and conventions

- Keep explanations concise and practical.
- Use the existing learning roadmap and module organization as the canonical structure.
- Link to existing sections rather than duplicating content.
- Use Mermaid only where diagrams are already supported by the VitePress plugin.

## Notes

- This repository is deployed as a docs site with base path `/sdm/`.
- There is no existing `.github` agent customization file yet.
- Avoid changing the `base` value in `.vitepress/config.ts` unless the deployment target changes.
