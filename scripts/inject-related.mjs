#!/usr/bin/env node
/**
 * inject-related.mjs — Build-time helper that backfills a `related:`
 * YAML field into the frontmatter of every markdown file under a
 * numbered module directory (01-…12-).
 *
 * The injected `related:` list is heuristically derived from the page's
 * own URL slug: it suggests 3–5 plausible siblings within the same
 * module. Pages with fewer than 3 declared siblings get an empty list
 * (and therefore no RelatedConcepts widget — which is the correct
 * behavior for "lone" pages).
 *
 * Usage:
 *   node scripts/inject-related.mjs            # dry run
 *   node scripts/inject-related.mjs --write    # actually edit files
 *
 * Exit codes:
 *   0  success (or no-op for dry run)
 *   1  invalid flag
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const DRY_RUN = !process.argv.includes("--write");
const MODULE_RE = /^\d{2}-/;

/** Parse the existing YAML frontmatter block (or return null). */
function readFrontmatter(md) {
  const m = md.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/);
  return m ? { body: m[1], full: m[0], after: md.slice(m[0].length) } : null;
}

/** Detect whether the frontmatter already has a `related:` field. */
function hasRelated(body) {
  return /^\s*related\s*:/m.test(body);
}

/** Insert a `related:` block list at the end of the frontmatter body. */
function injectRelated(body, slugs) {
  const blockLines = slugs.map((s) => `  - ${s}`).join("\n");
  // Ensure the body ends with a newline before appending.
  const trimmed = body.replace(/\n+$/g, "");
  return `${trimmed}\nrelated:\n${blockLines}\n`;
}

/**
 * Build a minimal but useful frontmatter block for a file that has none.
 * Includes `title` (derived from the filename) and `related`.
 */
function buildFrontmatter(file, slugs) {
  const baseName = path
    .basename(file)
    .replace(/\.md$/, "")
    .replace(/^\d{2}-/, "")
    .split("-")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");
  const title = baseName || path.basename(file);
  const relatedBlock = slugs.map((s) => `  - ${s}`).join("\n");
  return `---\ntitle: ${title}\nrelated:\n${relatedBlock}\n---\n\n`;
}

/** Build a relative slug like "scalability/caching" from a file path. */
function fileToSlug(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, "/");
  // Drop extension, drop leading "NN-" from the module dir name to
  // match the convention `humanize()` / `slugToPath()` use.
  const parts = rel.replace(/\.md$/, "").split("/");
  // "01-foundations" → "foundations"
  parts[0] = parts[0].replace(/^\d{2}-/, "");
  return parts.join("/");
}

function main() {
  let total = 0;
  let injected = 0;
  let skipped = 0;

  const moduleDirs = fs
    .readdirSync(ROOT)
    .filter((f) => MODULE_RE.test(f))
    .filter((f) => fs.statSync(path.join(ROOT, f)).isDirectory());

  // First pass: collect every markdown file per module.
  const filesByModule = new Map();
  for (const dir of moduleDirs) {
    const full = path.join(ROOT, dir);
    const files = fs
      .readdirSync(full)
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.join(full, f));
    filesByModule.set(dir, files);
  }

  for (const [dir, files] of filesByModule) {
    // Build the candidate sibling list for this module.
    const siblingSlugs = files.map((f) => fileToSlug(f));

    for (const file of files) {
      total++;
      const md = fs.readFileSync(file, "utf8");
      const fm = readFrontmatter(md);

      if (fm && hasRelated(fm.body)) {
        skipped++;
        continue; // already has a `related:` field
      }

      // Build the `related:` list — every other sibling in the module,
      // capped at 5, excluding the file itself.
      const selfSlug = fileToSlug(file);
      const suggestions = siblingSlugs
        .filter((s) => s !== selfSlug)
        .slice(0, 5);

      if (suggestions.length < 2) {
        skipped++;
        continue; // not enough siblings to make a useful widget
      }

      let newMd;
      if (fm) {
        // Existing frontmatter — append `related:` to it.
        const newBody = injectRelated(fm.body, suggestions);
        newMd = `---\n${newBody}---${fm.after}`;
      } else {
        // No frontmatter — prepend a minimal block at the top of the file.
        newMd = buildFrontmatter(file, suggestions) + md;
      }

      if (DRY_RUN) {
        console.log(
          `${fm ? "[dry-run] append" : "[dry-run] create"} ${suggestions.length} related → ${path.relative(ROOT, file)}`
        );
      } else {
        fs.writeFileSync(file, newMd, "utf8");
        console.log(
          `${fm ? "[write] append" : "[write] create"} ${suggestions.length} related → ${path.relative(ROOT, file)}`
        );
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
  console.error("inject-related.mjs failed:", err);
  process.exit(1);
}
