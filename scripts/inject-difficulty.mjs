#!/usr/bin/env node
/**
 * inject-difficulty.mjs — Build-time helper that inserts a
 * `<DifficultyBadge level="..." />` into the header of every markdown
 * file under a numbered module directory (01-…12-).
 *
 * Resolution rules (matching `.vitepress/theme/composables/useDifficulty.ts`):
 *   • If the frontmatter already has `difficulty: …`, use that.
 *   • Otherwise infer from the module number:
 *       01 → beginner, 02–07 → intermediate, 08–12 → advanced
 *
 * The badge is injected on the line immediately after the `# H1`
 * heading. If a `<DifficultyBadge ... />` is already present anywhere
 * in the page header area (first 25 lines after the H1), the file is
 * skipped.
 *
 * Usage:
 *   node scripts/inject-difficulty.mjs            # dry run
 *   node scripts/inject-difficulty.mjs --write    # actually edit files
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const DRY_RUN = !process.argv.includes("--write");
const MODULE_RE = /^\d{2}-/;

// Mirror the constants from `.vitepress/theme/composables/useDifficulty.ts`
// so this script runs without a build step.
const INFERRED = (() => {
  const map = {};
  map["01"] = "beginner";
  for (let i = 2; i <= 7; i++) map[String(i).padStart(2, "0")] = "intermediate";
  for (let i = 8; i <= 12; i++) map[String(i).padStart(2, "0")] = "advanced";
  return map;
})();

function inferLevel(moduleSlug) {
  const num = moduleSlug.match(/^(\d{2})/)?.[1];
  return INFERRED[num] ?? "intermediate";
}

function readFrontmatter(md) {
  const m = md.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/);
  if (!m) return null;
  return { body: m[1], full: m[0], after: md.slice(m[0].length) };
}

function extractDifficulty(body) {
  if (!body) return undefined;
  const m = body.match(/^\s*difficulty\s*:\s*"?([a-z]+)"?\s*$/im);
  if (!m) return undefined;
  return ["beginner", "intermediate", "advanced"].includes(m[1])
    ? m[1]
    : undefined;
}

function fileToSlug(filePath) {
  return path.relative(ROOT, filePath).replace(/\\/g, "/");
}

function main() {
  let total = 0;
  let injected = 0;
  let skipped = 0;

  const moduleDirs = fs
    .readdirSync(ROOT)
    .filter((f) => MODULE_RE.test(f))
    .filter((f) => fs.statSync(path.join(ROOT, f)).isDirectory());

  for (const dir of moduleDirs) {
    const full = path.join(ROOT, dir);
    const files = fs
      .readdirSync(full, { recursive: true })
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.join(full, f));

    for (const file of files) {
      total++;
      const md = fs.readFileSync(file, "utf8");
      const fm = readFrontmatter(md);
      const body = fm ? fm.body : "";

      const level = extractDifficulty(body) ?? inferLevel(dir);

      // Look at the page body (everything after frontmatter) to find
      // the H1 heading and check for an existing badge.
      const bodyAfterFm = fm ? md.slice(fm.full.length) : md;
      const lines = bodyAfterFm.split(/\r?\n/);

      const h1Idx = lines.findIndex((l) => /^#\s+\S/.test(l));
      if (h1Idx === -1) {
        skipped++;
        continue; // no H1 — nothing to anchor against
      }

      // Inspect the next 12 lines after the H1 for an existing badge.
      const headerArea = lines.slice(h1Idx, h1Idx + 12).join("\n");
      if (/<DifficultyBadge[\s>]/i.test(headerArea)) {
        skipped++;
        continue; // already injected
      }

      const badge = `<DifficultyBadge level="${level}" />`;
      // Insert one blank line + badge right after the H1 heading.
      const before = lines.slice(0, h1Idx + 1).join("\n");
      const after = lines.slice(h1Idx + 1).join("\n");
      const newBodyAfterFm = `${before}\n\n${badge}\n${after}`;
      const newMd = fm ? fm.full + newBodyAfterFm : newBodyAfterFm;

      const tag = fileToSlug(file);
      if (DRY_RUN) {
        console.log(`[dry-run] inject level="${level}" → ${tag}`);
      } else {
        fs.writeFileSync(file, newMd, "utf8");
        console.log(`[write] inject level="${level}" → ${tag}`);
      }
      injected++;
    }
  }

  console.log(
    `\n${DRY_RUN ? "[dry-run] " : ""}Summary: scanned ${total} files, ${injected} ${
      DRY_RUN ? "would be" : "were"
    } updated, ${skipped} skipped.`
  );
}

try {
  main();
} catch (err) {
  console.error("inject-difficulty.mjs failed:", err);
  process.exit(1);
}
