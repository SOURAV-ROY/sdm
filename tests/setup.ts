/**
 * Global Vitest setup — runs before every test file.
 *
 * Provides:
 *   • `ResizeObserver` polyfill (happy-dom doesn't include one)
 *   • `IntersectionObserver` polyfill (same)
 *   • `crypto.randomUUID` shim if missing
 *   • `localStorage` polyfill (Node's experimental Web Storage global shadows happy-dom's)
 *   • Console-warning suppression for known-noisy libs in tests
 */

import { vi } from "vitest";

// ─── ResizeObserver shim ──────────────────────────────────────────────────
if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverShim {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  // Assigning a minimal shim; shape intentionally narrower than the DOM type.
  globalThis.ResizeObserver = ResizeObserverShim;
}

// ─── IntersectionObserver shim ───────────────────────────────────────────
if (typeof globalThis.IntersectionObserver === "undefined") {
  class IntersectionObserverShim {
    readonly root: Element | null = null;
    readonly rootMargin = "0px";
    readonly thresholds: ReadonlyArray<number> = [];
    constructor(
      _cb: IntersectionObserverCallback,
      _opts?: IntersectionObserverInit
    ) {}
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  // Assigning a minimal shim; shape intentionally narrower than the DOM type.
  globalThis.IntersectionObserver = IntersectionObserverShim;
}

// ─── matchMedia (already in happy-dom but harmless to be defensive) ──────
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => true,
  });
}

// ─── localStorage / sessionStorage ───────────────────────────────────────
// Node 24+ defines `localStorage` as a global getter that returns `undefined`
// unless `--localstorage-file` is passed. Vitest only copies a happy-dom key
// onto the global when the key is absent from it (see `getWindowKeys`), so
// Node's stub wins and every `localStorage.clear()` in a spec throws.
// Shadow the stub with happy-dom's own Storage implementation.
if (typeof globalThis.localStorage === "undefined") {
  // `window === globalThis` under happy-dom, so this covers both.
  for (const key of ["localStorage", "sessionStorage"] as const) {
    Object.defineProperty(globalThis, key, {
      value: new Storage(),
      configurable: true,
      writable: true,
    });
  }
}

// ─── Suppress noisy console.warn during tests (dev-mode warnings) ────────
if (typeof process !== "undefined" && process.env.VITEST_QUIET !== "false") {
  const original = console.warn;
  console.warn = (...args: unknown[]) => {
    const first = String(args[0] ?? "");
    if (first.includes("[RelatedConcepts]")) return; // expected dev warnings
    original.apply(console, args as []);
  };
}
