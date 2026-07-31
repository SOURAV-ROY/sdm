# Contributing to System Design Mastery

Thanks for your interest in improving **System Design Mastery (SDM)** — every typo fix, diagram, and section helps the next engineer.

## Quick start

1. **Fork & clone** the repo.
2. `npm install` (Node 20+; we pin via `.nvmrc`).
3. `npm run dev` — content edits hot-reload at <http://localhost:5173>.
4. `npm run format` — Prettier formats Markdown/JSON/TS.
5. `npm run build` — verify the static site still builds.
6. Open a PR against `main`.

## What to contribute

| Type                  | Where it lives                    | Notes                                                    |
| --------------------- | --------------------------------- | -------------------------------------------------------- |
| New topic / deep dive | `<NN-topic>/<name>.md`            | Use the 7-section template below.                        |
| New real-world system | `07-real-world-systems/<system>/` | Each system gets its own subdirectory + `README.md`.     |
| Diagram               | Inline ` ```mermaid ` blocks      | Mermaid 10.x; verified by `npm run check:mermaid` in CI. |
| Translations          | Existing module directories       | Coordinate via an issue first.                           |
| Bug fix / typo        | Anywhere                          | Small fixes are merged quickly — no issue needed.        |

## The 7-section template for new topic pages

```markdown
# Title

> One-line summary.

## 1. Why this matters

## 2. Core concepts (table)

## 3. Deep dive (Mermaid + prose)

## 4. Trade-offs (decision → gain → cost)

## 5. Common interview pitfalls

## 6. Self-check questions (5, answers in <details>)

## 7. Related pages (auto prev/next + manual links)
```

If you add a new module directory, follow the `NN-kebab-case-name/` naming convention — the sidebar in `.vitepress/config.ts` auto-discovers it.

## Adding a new real-world system

```text
07-real-world-systems/<system-name>/
└── README.md     # Problem → Constraints → HLD → Deep dive → Failure modes → Numbers → Open questions
```

Use the same skeleton as the existing system pages (Twitter, Uber, Netflix), so the section reads as one cohesive collection.

## Front-matter (optional)

For pages that should appear in the zero-to-hero progress tracker, add:

```yaml
---
level: 3
module: databases
prerequisites: [01-foundations, 02-scalability]
est_minutes: 45
checkpoint: true
---
```

`scripts/build-manifest.ts` reads these and emits `content-manifest.json`, which the VitePress sidebar reads at build time.

## Local checks before opening a PR

```bash
npm run format:check      # Prettier (read-only)
npm run check:links       # markdown-link-check (after npm i -g markdown-link-check)
npm run build             # full VitePress build
```

CI runs the same set on every PR.

## Commit & PR conventions

- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`.
- One logical change per PR.
- Reference any related issue: `Closes #123`.
- New public pages must be added to the relevant module's `README.md` "Related pages" section.

## Code of conduct

By participating you agree to abide by the [Code of Conduct](./CODE_OF_CONDUCT.md). Be kind, be patient, assume good intent.
