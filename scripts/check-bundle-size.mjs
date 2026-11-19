#!/usr/bin/env node
/**
 * check-bundle-size.mjs — Build-time assertion for the phase-4 budget
 * (Tasks 1.2.6 and 4.1.2): each route must ship <300 KB of JS.
 *
 * Runs AFTER `npm run build:local`. Walks `.vitepress/dist/assets/` and
 * reports the largest assets. Exits non-zero if any JS asset exceeds the
 * JS budget, or if any CSS asset exceeds the CSS budget.
 *
 * Why CSS has its own budget: Tasks 1.2.6/4.1.2 specify a *JS* budget. CSS is
 * a shared, highly-compressible asset (the theme CSS is ~311 KB raw but only
 * ~48 KB over the wire), so measuring it raw against a JS threshold produced
 * false positives. CSS is therefore budgeted on gzip size instead, which
 * reflects what users actually download while still catching real bloat.
 *
 * Usage:
 *   node scripts/check-bundle-size.mjs [--budget=300] [--css-budget=100] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "..");

export const DEFAULT_BUDGET_KB = 300;
export const DEFAULT_CSS_BUDGET_KB = 100;

export function kb(bytes) {
  return Math.round((bytes / 1024) * 10) / 10;
}

/** Classify an asset by extension. */
export function assetKind(name) {
  if (/\.m?js$/.test(name)) return "js";
  if (/\.css$/.test(name)) return "css";
  return null;
}

/** Read asset descriptors from a directory (no analysis). */
export function readAssets(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => assetKind(f) !== null)
    .map((f) => {
      const bytes = fs.statSync(path.join(dir, f)).size;
      let gzipBytes = bytes;
      if (assetKind(f) === "css") {
        gzipBytes = zlib.gzipSync(fs.readFileSync(path.join(dir, f))).length;
      }
      return {
        name: f,
        bytes,
        gzipBytes,
        kind: assetKind(f),
        kb: kb(bytes),
        gzipKb: kb(gzipBytes),
      };
    });
}

/**
 * Core check used by main(): compares JS raw and CSS gzipped against budgets.
 */
export function buildReport(dir, jsBudgetKb, cssBudgetKb) {
  const files = readAssets(dir);
  const totalKb = kb(files.reduce((s, f) => s + f.bytes, 0));
  const overBudget = files.filter((f) =>
    f.kind === "js" ? f.kb > jsBudgetKb : f.gzipKb > cssBudgetKb
  );
  const sorted = [...files].sort((a, b) => b.bytes - a.bytes);
  return {
    jsBudgetKb,
    cssBudgetKb,
    totalKb,
    fileCount: files.length,
    overBudget,
    largest: sorted.slice(0, 10),
    files: sorted,
  };
}

function main() {
  const args = process.argv.slice(2);
  const budgetArg = args.find((a) => a.startsWith("--budget="));
  const cssBudgetArg = args.find((a) => a.startsWith("--css-budget="));
  const jsBudgetKb = budgetArg
    ? Number(budgetArg.split("=")[1])
    : DEFAULT_BUDGET_KB;
  const cssBudgetKb = cssBudgetArg
    ? Number(cssBudgetArg.split("=")[1])
    : DEFAULT_CSS_BUDGET_KB;
  const JSON_MODE = args.includes("--json");
  const DIST_ASSETS = path.join(ROOT, ".vitepress/dist/assets");

  if (!fs.existsSync(DIST_ASSETS)) {
    console.error(
      `✕ ${DIST_ASSETS} not found — run \`npm run build:local\` first.`
    );
    process.exit(1);
  }

  const report = buildReport(DIST_ASSETS, jsBudgetKb, cssBudgetKb);

  if (JSON_MODE) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(report.overBudget.length ? 1 : 0);
  }

  console.log(
    `\n📦 Bundle report — JS ≤ ${jsBudgetKb} KB (raw) | CSS ≤ ${cssBudgetKb} KB (gzip) | total raw: ${report.totalKb} KB\n`
  );

  const PAD_NAME = Math.min(
    60,
    Math.max(...report.files.map((f) => f.name.length))
  );
  console.log(
    `${"asset".padEnd(PAD_NAME)}  ${"raw".padStart(9)}  ${"gzip".padStart(9)}  ${"bar"}`
  );
  console.log("─".repeat(PAD_NAME + 26));
  for (const f of report.largest) {
    const shown = f.kind === "css" ? `${f.gzipKb} KB*` : `${f.kb} KB`;
    const bar = "█".repeat(Math.min(40, Math.round(f.kb / 10)));
    const flag = report.overBudget.includes(f) ? "✕" : " ";
    console.log(
      `${f.name.padEnd(PAD_NAME)}  ${(f.kb + " KB").padStart(9)}  ${shown.padStart(9)}  ${flag} ${bar}`
    );
  }
  if (report.fileCount > report.largest.length) {
    console.log(`  … ${report.fileCount - report.largest.length} more file(s)`);
  }
  console.log("\n  * CSS budget is measured on gzip size (wire transfer).");

  if (report.overBudget.length) {
    console.error(
      `\n✕ ${report.overBudget.length} asset(s) exceed their budget:`
    );
    for (const f of report.overBudget) {
      const size = f.kind === "css" ? `${f.gzipKb} KB gzip` : `${f.kb} KB`;
      console.error(`  • ${f.name} — ${size} (${f.kind} budget)`);
    }
    process.exit(1);
  }

  console.log("\n✓ All assets within budget.");
}

// Only run the CLI when executed directly (not when imported by tests).
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    main();
  } catch (err) {
    console.error("check-bundle-size.mjs failed:", err);
    process.exit(1);
  }
}
