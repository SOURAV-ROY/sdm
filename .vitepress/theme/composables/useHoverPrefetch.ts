// Task 4.1.8 — prefetch the next/prev page chunk on hover/focus of the doc
// footer pager links. This complements VitePress' built-in prefetch
// (themeConfig `router.prefetchLinks`, enabled by default), which uses an
// IntersectionObserver and therefore only kicks in once the pager links are
// scrolled into view — too late for a fast click-through.
//
// The prefetch mirrors VitePress' own implementation in
// `client/app/composables/preFetch.js`: resolve the page path to its hashed
// chunk filename via `window.__VP_HASH_MAP__` (injected into every page's
// HTML) and warm the HTTP cache with `<link rel="prefetch">`.

interface HashMapWindow extends Window {
  __VP_HASH_MAP__?: Record<string, string>;
}

const prefetched = new Set<string>();

// Replicates vitepress' client-side `pathToFile()` for the production build:
// `/foo/bar` -> `foo_bar.md` -> `assets/foo_bar.md.<hash>.js`
export function resolvePageChunk(pathname: string): string | null {
  const hashMap = (window as HashMapWindow).__VP_HASH_MAP__;
  if (!hashMap) return null;

  const base = import.meta.env.BASE_URL;
  let pagePath = pathname.replace(/\.html$/, "");
  pagePath = decodeURIComponent(pagePath);
  pagePath = pagePath.replace(/\/$/, "/index"); // /foo/ -> /foo/index

  const rel = pagePath.startsWith(base)
    ? pagePath.slice(base.length)
    : pagePath.slice(1);
  let mdPath = (rel.replace(/\//g, "_") || "index") + ".md";

  let hash = hashMap[mdPath.toLowerCase()];
  if (!hash) {
    // /foo/ links produce `foo_index.md`; the page may be built as `foo.md`
    mdPath = mdPath.endsWith("_index.md")
      ? mdPath.slice(0, -9) + ".md"
      : mdPath.slice(0, -3) + "_index.md";
    hash = hashMap[mdPath.toLowerCase()];
  }
  if (!hash) return null;

  return `${base}assets/${mdPath}.${hash}.js`;
}

function prefetch(url: string) {
  if (prefetched.has(url)) return;
  prefetched.add(url);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = url;
  document.head.appendChild(link);
}

function onIntent(e: Event) {
  const anchor = (e.target as Element | null)?.closest?.(
    ".VPDocFooter a.pager-link"
  ) as HTMLAnchorElement | null;
  if (!anchor || anchor.target === "_blank") return;

  const url = new URL(anchor.href, window.location.href);
  if (url.hostname !== window.location.hostname) return;
  if (url.pathname === window.location.pathname) return;

  const chunk = resolvePageChunk(url.pathname);
  if (chunk) prefetch(chunk);
}

export function initHoverPrefetch() {
  if (!import.meta.env.PROD || typeof window === "undefined") return;

  // Window-level guard: the listeners live on `document`, so a module reload
  // (HMR, test resets) must not stack duplicate handlers.
  const w = window as unknown as { __sdmHoverPrefetchInit?: boolean };
  if (w.__sdmHoverPrefetchInit) return;
  w.__sdmHoverPrefetchInit = true;

  // Respect the same constraints as VitePress' built-in prefetch.
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (conn && (conn.saveData || /2g/.test(conn.effectiveType ?? ""))) return;

  document.addEventListener("pointerover", onIntent, { passive: true });
  document.addEventListener("focusin", onIntent);
}
