import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  PWA_GLOB_PATTERNS,
  PWA_MAX_FILE_BYTES,
  PWA_MD_EXCLUDES,
  PWA_RUNTIME_CACHE,
  buildPageManifestEntries,
  buildPwaOptions,
  pageOutputUrl,
} from "../../scripts/pwa-config";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = join(ROOT, ".vitepress/dist");

describe("pwa-config — Workbox options", () => {
  const options = buildPwaOptions(ROOT);

  it("uses self-updating registration with manual theme registration", () => {
    expect(options.registerType).toBe("autoUpdate");
    expect(options.injectRegister).toBeNull();
    expect(options.devOptions!.enabled).toBe(false);
  });

  it("ships a web app manifest with an icon and standalone display", () => {
    const manifest = options.manifest as any;
    expect(manifest.name).toBe("System Design Mastery");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons[0].src).toBe("/logo.webp");
  });

  it("precache covers pages/assets and allows the large search index", () => {
    expect(PWA_GLOB_PATTERNS[0]).toContain("**/*.{html,js,css");
    expect(options.workbox!.globPatterns).toEqual([...PWA_GLOB_PATTERNS]);
    expect(PWA_MAX_FILE_BYTES).toBeGreaterThan(1_900_000);
    expect(options.workbox!.maximumFileSizeToCacheInBytes).toBe(
      PWA_MAX_FILE_BYTES
    );
  });

  it("supports offline navigation via a network-first fallback", () => {
    const workbox = options.workbox!;
    expect(workbox.navigateFallback).toBe("/index.html");
    expect(workbox.navigateFallbackAllowlist![0].test("/")).toBe(true);
    expect(workbox.navigateFallbackAllowlist![0].test("/assets/x.js")).toBe(
      false
    );
    const rule = workbox.runtimeCaching![0];
    expect(
      (rule.urlPattern as Function)({ request: { mode: "navigate" } })
    ).toBe(true);
    expect(
      (rule.urlPattern as Function)({ request: { mode: "same-origin" } })
    ).toBe(false);
    expect(rule.handler).toBe("NetworkFirst");
    expect(rule.options!.cacheName).toBe(PWA_RUNTIME_CACHE);
  });

  it("precaches every reader-facing Markdown page as HTML", () => {
    expect(Object.isFrozen(PWA_MD_EXCLUDES)).toBe(true);
    expect(
      pageOutputUrl(join(ROOT, "01-foundations/networking.md"), ROOT)
    ).toBe("01-foundations/networking.html");
    const entries = options.workbox!.additionalManifestEntries!;
    const urls = entries.map((entry: any) => entry.url);
    expect(urls).toContain("01-foundations/networking.html");
    expect(urls).toContain("README.html");
    expect(
      urls.some((url) =>
        url.split("/").some((segment: string) => segment.startsWith("."))
      )
    ).toBe(false);
    expect(entries.every((entry: any) => entry.revision.length === 32)).toBe(
      true
    );
  });

  it("refreshes the caches on activation", () => {
    expect(options.workbox!.cleanupOutdatedCaches).toBe(true);
    expect(options.workbox!.skipWaiting).toBe(true);
    expect(options.workbox!.clientsClaim).toBe(true);
  });

  it("is wired into the VitePress config", () => {
    const config = readFileSync(join(ROOT, ".vitepress/config.ts"), "utf8");
    expect(config).toContain('from "vite-plugin-pwa"');
    expect(config).toContain("buildPwaOptions(");
  });
});

describe.skipIf(!existsSync(DIST))(
  "Task 4.1.5 — generated build output",
  () => {
    it("emits a service worker and a web app manifest", () => {
      expect(existsSync(join(DIST, "sw.js"))).toBe(true);
      const manifest = ["manifest.webmanifest", "manifest.json"].find((name) =>
        existsSync(join(DIST, name))
      );
      expect(manifest).toBeDefined();
      const content = readFileSync(join(DIST, manifest!), "utf8");
      expect(content).toContain("System Design Mastery");
    });

    it("precache manifest includes documentation pages", () => {
      const sw = readFileSync(join(DIST, "sw.js"), "utf8");
      expect(sw).toMatch(/index\.html/);
      expect(sw).toMatch(/precacheAndRoute/);
    });
  }
);
