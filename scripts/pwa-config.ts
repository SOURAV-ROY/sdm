/**
 * pwa-config.mjs — Task 4.1.5: the Workbox configuration used by
 * `vite-plugin-pwa` to generate a production service worker for offline
 * reading. Kept side-effect-light so the options can be unit-tested without
 * a full Vite build.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** Directories that contain Markdown but are not reader-facing pages. */
export const PWA_MD_EXCLUDES = Object.freeze([
  ".vitepress",
  ".github",
  "node_modules",
  "tests",
  "coverage",
]);

/** VitePress emits `<source>.md` as `<source>.html` (cleanUrls: true). */
export function pageOutputUrl(markdownFile: string, rootDir: string): string {
  const relative = path
    .relative(rootDir, markdownFile)
    .replace(/\\/g, "/")
    .replace(/\.md$/i, "");
  // Workbox precache entries must be origin-relative (no leading slash).
  return `${relative}.html`;
}

/**
 * VitePress renders HTML after the Vite client build finishes, so the PWA
 * plugin cannot discover those files via globPatterns. Precache them from the
 * Markdown sources instead; revisions are content hashes so edits bust cache.
 */
export function buildPageManifestEntries(
  rootDir: string
): Array<{ url: string; revision: string }> {
  const entries: Array<{ url: string; revision: string }> = [];
  const visit = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const absolute = path.join(dir, name);
      const stat = fs.statSync(absolute);
      if (stat.isDirectory()) {
        // Hidden directories (.puku, .vitepress,GitHub, …) are developer
        // artifacts and are never emitted as public HTML by VitePress.
        if (!name.startsWith(".") && !PWA_MD_EXCLUDES.includes(name)) {
          visit(absolute);
        }
        continue;
      }
      if (!/\.md$/i.test(name)) continue;
      const source = fs.readFileSync(absolute);
      entries.push({
        url: pageOutputUrl(absolute, rootDir),
        revision: crypto.createHash("md5").update(source).digest("hex"),
      });
    }
  };
  visit(rootDir);
  return entries.sort((a, b) => a.url.localeCompare(b.url));
}

/** Cache used for cross-origin/navigation fallbacks. */
export const PWA_RUNTIME_CACHE = "sdm-offline-v1";

/** Local search index alone is ~1.9 MB; Workbox's 2 MiB default is too tight. */
export const PWA_MAX_FILE_BYTES = 3_000_000;

/** File types included in the offline precache manifest. */
export const PWA_GLOB_PATTERNS = Object.freeze([
  "**/*.{html,js,css,json,svg,webp,avif,woff2}",
]);

/**
 * Build the VitePWA options. Registration is manual (`injectRegister: null`)
 * because VitePress owns the document head; the theme registers through
 * `virtual:pwa-register` on the client instead.
 */
import type { VitePWAOptions } from "vite-plugin-pwa";

export function buildPwaOptions(
  rootDir = process.cwd()
): Partial<VitePWAOptions> {
  return {
    registerType: "autoUpdate",
    injectRegister: null,
    includeAssets: ["logo.webp", "logo-dark.webp", "logo-light.webp"],
    manifest: {
      name: "System Design Mastery",
      short_name: "SDM",
      description: "Structured system design guides, diagrams and visualizers.",
      lang: "en",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#03694b",
      icons: [
        {
          src: "/logo.webp",
          sizes: "640x640",
          type: "image/webp",
          purpose: "any",
        },
      ],
    },
    workbox: {
      cleanupOutdatedCaches: true,
      clientsClaim: true,
      skipWaiting: true,
      maximumFileSizeToCacheInBytes: PWA_MAX_FILE_BYTES,
      globPatterns: [...PWA_GLOB_PATTERNS],
      additionalManifestEntries: buildPageManifestEntries(rootDir),
      navigateFallback: "/index.html",
      navigateFallbackAllowlist: [/^\/(?!assets\/).*$/],
      runtimeCaching: [
        {
          urlPattern: ({ request }) => request?.mode === "navigate",
          handler: "NetworkFirst",
          options: {
            cacheName: PWA_RUNTIME_CACHE,
            networkTimeoutSeconds: 3,
          },
        },
      ],
    },
    devOptions: { enabled: false },
  };
}
