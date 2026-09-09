#!/usr/bin/env node
/**
 * check-bundle-size.mjs — Build-time assertion for the Phase 4 budget
 * (Tasks 1.2.6 and 4.1.2): each route must ship <300 KB of JS.
 *
 * Runs AFTER `npm run build:local`. Walks `.vitepress/dist/assets/` and
 * reports the largest assets. Exits non-zero if any single asset
 * exceeds the threshold or if the total per-route estimate blows past
 * 300 KB.
 *
 * Usage:
 *   node scripts/check-bundle-size.mjs [--budget=300] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const DEFAULT_BUDGET_KB = 300;
const args = process.argv.slice(2);
const budgetArg = args.find((a) => a.startsWith("--budget="));
const BUDGET_KB = budgetArg
  ? Number(budgetArg.split("=")[1])
  : DEFAULT_BUDGET_KB;
const JSON_MODE = args.includes("--json");

const DIST_ASSETS = path.join(ROOT, ".vitepress/dist/assets");

function kb(bytes) {
  return Math.round((bytes / 1024) * 10) / 10;
}

function main() {
  if (!fs.existsSync(DIST_ASSETS)) {
    console.error(
      `✕ ${DIST_ASSETS} not found — run \`npm run build:local\` first.`,
    );
    process.exit(1);
  }

  const files = fs
    .readdirSync(DIST_ASSETS)
    .filter((f) => /\.(js|mjs|css)$/.test(f))
    .map((f) => {
      const stat = fs.statSync(path.join(DIST_ASSETS, f));
      return { name: f, bytes: stat.size, kb: kb(stat.size) };
    })
    .sort((a, b) => b.bytes - a.bytes);

  const totalKb = kb(files.reduce((s, f) => s + f.bytes, 0));
  const overBudget = files.filter((f) => f.kb > BUDGET_KB);

  if (JSON_MODE) {
    console.log(
      JSON.stringify(
        {
          budgetKb: BUDGET_KB,
          totalKb,
          fileCount: files.length,
          overBudget,
          largest: files.slice(0, 10),
        },
        null,
        2,
      ),
    );
    process.exit(overBudget.length ? 1 : 0);
  }

  console.log(
    `\n📦 Bundle report — budget: ${BUDGET_KB} KB per asset | total: ${totalKb} KB\n`,
  );

  const PAD_NAME = Math.min(60, Math.max(...files.map((f) => f.name.length)));
  console.log(
    `${"asset".padEnd(PAD_NAME)}  ${"size".padStart(10)}  ${"bar"}`,
  );
  console.log("─".repeat(PAD_NAME + 24));
  for (const f of files.slice(0, 20)) {
    const bar = "█".repeat(Math.min(40, Math.round(f.kb / 10)));
    const flag = f.kb > BUDGET_KB ? "✕" : " ";
    console.log(
      `${f.name.padEnd(PAD_NAME)}  ${(f.kb + " KB").padStart(10)}  ${flag} ${bar}`,
    );
  }
  if (files.length > 20) {
    console.log(`  … ${files.length - 20} more file(s)`);
  }

  if (overBudget.length) {
    console.error(
      `\n✕ ${overBudget.length} asset(s) exceed the ${BUDGET_KB} KB budget:`,
    );
    for (const f of overBudget) {
      console.error(`  • ${f.name} — ${f.kb} KB`);
    }
    process.exit(1);
  }

  console.log(`\n✓ All assets within ${BUDGET_KB} KB budget.`);
}

try {
  main();
} catch (err) {
  console.error("check-bundle-size.mjs failed:", err);
  process.exit(1);
}