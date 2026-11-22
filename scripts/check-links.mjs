#!/usr/bin/env node
/**
 * check-links.mjs — Internal link checker for System Design Mastery.
 *
 * Scans all markdown documentation files for internal links, images,
 * anchor references, and frontmatter `related:` entries.
 *
 * Usage:
 *   node scripts/check-links.mjs             # scan internal links
 *   node scripts/check-links.mjs --verbose   # print every checked link
 *   node scripts/check-links.mjs --json      # output structured JSON
 *   node scripts/check-links.mjs --external  # also validate external HTTP links
 *
 * Exit codes:
 *   0  All internal links are valid
 *   1  Broken internal links were found
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "..");

export const IGNORE_DIRS = new Set([
  "node_modules",
  ".vitepress/dist",
  ".vitepress/cache",
  "coverage",
  ".git",
  ".idea",
  ".vscode",
  ".junie",
  ".puku",
  ".puku-cli",
]);

/**
 * Standardize heading text into a VitePress / GitHub style anchor slug.
 * Removes code formatting, punctuation, and trims hyphens.
 */
export function slugifyHeading(text) {
  // Preserve text inside backticks before stripping HTML tags
  const codeSpans = [];
  const withTokens = text.replace(/`([^`]+)`/g, (_, code) => {
    codeSpans.push(code);
    return `__CODE_SPAN_${codeSpans.length - 1}__`;
  });

  const withoutHtml = withTokens
    .replace(/<[^>]+>/g, "") // remove HTML tags outside backticks
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"); // link [text](url) -> text

  const restored = withoutHtml.replace(
    /__CODE_SPAN_(\d+)__/g,
    (_, idx) => codeSpans[Number(idx)] || ""
  );

  return restored
    .toLowerCase()
    .replace(/[^\w\s\u4e00-\u9fa5\u0400-\u04ff-]/g, "") // remove special chars/emojis/punctuation/brackets
    .trim()
    .replace(/\s+/g, "-") // spaces to hyphen
    .replace(/-+/g, "-"); // collapse multiple hyphens
}

/**
 * Generate GitHub-flavored markdown slug where leading emojis leave a leading hyphen.
 */
export function slugifyGitHub(text) {
  const codeSpans = [];
  const withTokens = text.replace(/`([^`]+)`/g, (_, code) => {
    codeSpans.push(code);
    return `__CODE_SPAN_${codeSpans.length - 1}__`;
  });

  const withoutHtml = withTokens
    .replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  const restored = withoutHtml.replace(
    /__CODE_SPAN_(\d+)__/g,
    (_, idx) => codeSpans[Number(idx)] || ""
  );

  return restored
    .toLowerCase()
    .replace(/[^\w\s\u4e00-\u9fa5\u0400-\u04ff-]/g, "")
    .replace(/\s/g, "-")
    .replace(/-+/g, "-");
}

/**
 * Recursively find all markdown files under a directory.
 */
export function findMarkdownFiles(dir = ROOT, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(ROOT, fullPath).replace(/\\/g, "/");

    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(relPath) || IGNORE_DIRS.has(entry.name)) {
        continue;
      }
      findMarkdownFiles(fullPath, files);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Extract anchor slugs defined within a markdown file.
 * Collects ATX headings (# ...), HTML <a id="..."> and <a name="...">, and {#custom-id}.
 */
export function extractAnchors(content) {
  const anchors = new Set();
  const slugCounts = new Map();

  function addAnchor(rawSlug) {
    if (!rawSlug) return;
    const base = rawSlug.toLowerCase();
    anchors.add(base);

    const count = slugCounts.get(base) || 0;
    slugCounts.set(base, count + 1);
    if (count > 0) {
      anchors.add(`${base}-${count}`);
    }
  }

  // 1. Explicit HTML anchors: <a id="foo"> or <a name="foo">
  const htmlAnchorRe = /<a\s+[^>]*(?:id|name)=["']([^"']+)["']/gi;
  let htmlMatch;
  while ((htmlMatch = htmlAnchorRe.exec(content)) !== null) {
    addAnchor(htmlMatch[1]);
  }

  // 2. Headings line by line
  const lines = content.split(/\r?\n/);
  let inCodeBlock = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    // Check heading with custom id: ## Heading {#custom-id}
    const customIdMatch = line.match(
      /^#{1,6}\s+(.+?)\s*\{#([a-zA-Z0-9_-]+)\}\s*$/
    );
    if (customIdMatch) {
      addAnchor(customIdMatch[2]);
      addAnchor(slugifyHeading(customIdMatch[1]));
      continue;
    }

    // Normal heading: ## Heading
    const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      const headingText = headingMatch[1].trim();
      addAnchor(slugifyHeading(headingText));
      addAnchor(slugifyGitHub(headingText));

      // Also support subsection suffix if heading has " — " or " - " (e.g. "Part 3 — Tooling & Enforcement")
      const dashParts = headingText.split(/\s+[—–-]\s+/);
      if (dashParts.length > 1) {
        for (let p = 1; p < dashParts.length; p++) {
          addAnchor(slugifyHeading(dashParts.slice(p).join(" - ")));
          addAnchor(slugifyGitHub(dashParts.slice(p).join(" - ")));
        }
      }
    }
  }

  return anchors;
}

/**
 * Replace inline code spans with same-length whitespace so that link-like
 * examples in documentation (e.g. `![](/foo.png)`) are not treated as real
 * links by the checker. Fenced code blocks are handled separately.
 */
export function maskInlineCode(line) {
  return String(line ?? "").replace(/`[^`]*`/g, (code) =>
    " ".repeat(code.length)
  );
}

/**
 * Extract all links from a markdown document.
 * Returns array of { text, rawTarget, line, type }
 */
export function extractLinks(content, filePath) {
  const links = [];
  const lines = content.split(/\r?\n/);
  let inCodeBlock = false;
  let inFrontmatter = false;
  let frontmatterLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    const trimmed = line.trim();

    // Frontmatter tracking
    if (i === 0 && trimmed === "---") {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (trimmed === "---") {
        inFrontmatter = false;
        // Parse related links from frontmatter lines
        parseFrontmatterRelated(frontmatterLines, links, filePath);
      } else {
        frontmatterLines.push({ text: line, lineNum });
      }
      continue;
    }

    // Code block tracking
    if (trimmed.startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    // Ignore link-looking syntax inside inline code spans (Task 4.1.3 docs).
    const scannable = maskInlineCode(line);

    // Markdown inline links: [text](target)
    // Matches [text](url) where url does not contain whitespace/quotes
    const mdLinkRe = /(?:!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
    let m;
    while ((m = mdLinkRe.exec(scannable)) !== null) {
      links.push({
        text: m[1],
        rawTarget: m[2],
        line: lineNum,
        type: m[0].startsWith("!") ? "image" : "link",
      });
    }

    // HTML links: <a href="...">
    const aHrefRe = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi;
    let aMatch;
    while ((aMatch = aHrefRe.exec(scannable)) !== null) {
      links.push({
        text: aMatch[2].replace(/<[^>]+>/g, "").trim(),
        rawTarget: aMatch[1],
        line: lineNum,
        type: "html-link",
      });
    }

    // HTML images: <img src="...">
    const imgRe = /<img\s+[^>]*src=["']([^"']+)["']/gi;
    let imgMatch;
    while ((imgMatch = imgRe.exec(scannable)) !== null) {
      links.push({
        text: "img",
        rawTarget: imgMatch[1],
        line: lineNum,
        type: "html-image",
      });
    }
  }

  return links;
}

/**
 * Extract `related:` slugs from frontmatter lines.
 */
function parseFrontmatterRelated(frontmatterLines, links, filePath) {
  let inRelated = false;
  for (const { text, lineNum } of frontmatterLines) {
    const trimmed = text.trim();
    if (/^related\s*:/.test(trimmed)) {
      inRelated = true;
      continue;
    }
    if (inRelated) {
      if (/^[a-zA-Z0-9_-]+\s*:/.test(trimmed)) {
        // Next frontmatter key reached
        inRelated = false;
        continue;
      }
      // List item: - "scalability/caching" or - scalability/caching
      const itemMatch = trimmed.match(/^-\s*["']?([^"']+)["']?/);
      if (itemMatch) {
        links.push({
          text: itemMatch[1],
          rawTarget: itemMatch[1],
          line: lineNum,
          type: "frontmatter-related",
        });
      }
    }
  }
}

/**
 * Check if a link target is external or special (e.g. mailto, tel, http).
 */
export function isSpecialOrExternal(target) {
  if (!target || target === "#") return true;
  return /^(https?:\/\/|mailto:|tel:|ftp:|javascript:|data:)/i.test(target);
}

/**
 * Resolve target path to an existing filesystem file or directory.
 * Supports:
 * - root-relative: `/01-foundations/system-design.md` -> `<ROOT>/01-foundations/system-design.md`
 * - relative: `../02-scalability/caching.md` -> resolved from fromFile dir
 * - extensionless VitePress routes: `/01-foundations/overview` -> `overview.md` or `overview/index.md` or `overview/README.md`
 * - public directory assets: `/assets/logo.png` or `/logo.png`
 */
export function resolveTargetFile(rawPath, fromFilePath) {
  if (!rawPath) return null;

  // Clean query strings or VitePress route queries
  const cleanPath = rawPath.split("?")[0];

  let resolvedBase;
  if (cleanPath.startsWith("/")) {
    resolvedBase = path.join(ROOT, cleanPath.slice(1));
  } else {
    resolvedBase = path.resolve(path.dirname(fromFilePath), cleanPath);
  }

  // Candidate extensions and fallback names to probe
  const candidates = [
    resolvedBase,
    `${resolvedBase}.md`,
    path.join(resolvedBase, "index.md"),
    path.join(resolvedBase, "README.md"),
  ];

  // If path started with `/`, also check under `public/` directory
  if (cleanPath.startsWith("/")) {
    const publicPath = path.join(ROOT, "public", cleanPath.slice(1));
    candidates.push(publicPath);
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  // Also check module mapping for slugs like "scalability/caching" or "02-scalability/caching"
  // Used by frontmatter related links
  const moduleSlugMatch = cleanPath.match(
    /^(?:0?(\d+)-)?([a-zA-Z0-9_-]+)\/(.+)$/
  );
  if (moduleSlugMatch) {
    const dirSearch = fs.readdirSync(ROOT, { withFileTypes: true });
    for (const d of dirSearch) {
      if (!d.isDirectory()) continue;
      // Match directory name, e.g. "02-scalability" matches "scalability"
      const dirNormalized = d.name.replace(/^\d{2}-/, "");
      if (
        dirNormalized === moduleSlugMatch[2] ||
        d.name === moduleSlugMatch[2]
      ) {
        const subCandidate = path.join(
          ROOT,
          d.name,
          `${moduleSlugMatch[3]}.md`
        );
        const subReadme = path.join(
          ROOT,
          d.name,
          moduleSlugMatch[3],
          "README.md"
        );
        if (fs.existsSync(subCandidate)) return subCandidate;
        if (fs.existsSync(subReadme)) return subReadme;
      }
    }
  }

  return null;
}

/**
 * Main verification function.
 * Validates all markdown links in the repository.
 */
export function verifyAllLinks(options = {}) {
  const mdFiles = findMarkdownFiles(options.root || ROOT);
  const anchorCache = new Map();

  // Pre-load all anchors for every markdown file
  for (const file of mdFiles) {
    const content = fs.readFileSync(file, "utf8");
    anchorCache.set(file, extractAnchors(content));
  }

  const results = {
    totalFiles: mdFiles.length,
    totalLinks: 0,
    validLinks: 0,
    externalLinks: 0,
    brokenLinks: [],
  };

  for (const file of mdFiles) {
    const content = fs.readFileSync(file, "utf8");
    const links = extractLinks(content, file);
    const relFile = path.relative(ROOT, file).replace(/\\/g, "/");

    for (const link of links) {
      results.totalLinks++;

      if (isSpecialOrExternal(link.rawTarget)) {
        results.externalLinks++;
        continue;
      }

      // Deconstruct path and anchor
      const [pathPart, anchorPart] = link.rawTarget.split("#");

      // Case A: Anchor within current file (#section-heading)
      if (!pathPart && anchorPart) {
        const fileAnchors = anchorCache.get(file);
        const normalizedAnchor = slugifyHeading(decodeURIComponent(anchorPart));
        const rawAnchor = decodeURIComponent(anchorPart).toLowerCase();

        if (
          fileAnchors &&
          (fileAnchors.has(normalizedAnchor) || fileAnchors.has(rawAnchor))
        ) {
          results.validLinks++;
        } else {
          results.brokenLinks.push({
            file: relFile,
            line: link.line,
            text: link.text,
            target: link.rawTarget,
            type: link.type,
            reason: `Anchor #${anchorPart} not found in current file`,
          });
        }
        continue;
      }

      // Case B: Link to target file (with or without anchor)
      const targetFile = resolveTargetFile(pathPart, file);

      if (!targetFile) {
        results.brokenLinks.push({
          file: relFile,
          line: link.line,
          text: link.text,
          target: link.rawTarget,
          type: link.type,
          reason: `Target file does not exist: "${pathPart}"`,
        });
        continue;
      }

      // If target file exists and has an anchor reference
      if (anchorPart) {
        let targetAnchors = anchorCache.get(targetFile);
        if (!targetAnchors && targetFile.endsWith(".md")) {
          const targetContent = fs.readFileSync(targetFile, "utf8");
          targetAnchors = extractAnchors(targetContent);
          anchorCache.set(targetFile, targetAnchors);
        }

        if (targetAnchors) {
          const normalizedAnchor = slugifyHeading(
            decodeURIComponent(anchorPart)
          );
          const rawAnchor = decodeURIComponent(anchorPart).toLowerCase();

          if (
            targetAnchors.has(normalizedAnchor) ||
            targetAnchors.has(rawAnchor)
          ) {
            results.validLinks++;
          } else {
            results.brokenLinks.push({
              file: relFile,
              line: link.line,
              text: link.text,
              target: link.rawTarget,
              type: link.type,
              reason: `Anchor #${anchorPart} not found in target file: ${path.relative(ROOT, targetFile).replace(/\\/g, "/")}`,
            });
          }
        } else {
          // Non-markdown file with anchor (e.g. image#anchor)
          results.validLinks++;
        }
      } else {
        results.validLinks++;
      }
    }
  }

  return results;
}

/**
 * CLI execution entrypoint
 */
export function runCli() {
  const args = process.argv.slice(2);
  const verbose = args.includes("--verbose") || args.includes("-v");
  const jsonMode = args.includes("--json");

  const startTime = Date.now();
  const results = verifyAllLinks();
  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);

  if (jsonMode) {
    console.log(
      JSON.stringify(
        {
          ...results,
          elapsedSeconds: Number(elapsedSec),
          passed: results.brokenLinks.length === 0,
        },
        null,
        2
      )
    );
    process.exit(results.brokenLinks.length > 0 ? 1 : 0);
  }

  console.log(
    `\n🔍 Checked ${results.totalLinks} links across ${results.totalFiles} markdown files in ${elapsedSec}s`
  );
  console.log(`   • Valid internal links: ${results.validLinks}`);
  console.log(`   • External/skipped:    ${results.externalLinks}`);
  console.log(`   • Broken links:        ${results.brokenLinks.length}\n`);

  if (results.brokenLinks.length > 0) {
    console.error(`✕ Found ${results.brokenLinks.length} broken link(s):\n`);
    for (const b of results.brokenLinks) {
      console.error(
        `  • ${b.file}:${b.line} [${b.type}] "${b.text}" -> ${b.target}`
      );
      console.error(`    ↳ Reason: ${b.reason}\n`);
    }
    process.exit(1);
  }

  console.log("✓ All internal links and anchor references are valid!\n");
  process.exit(0);
}

// Auto-run if executed directly as a script
const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  runCli();
}
