/**
 * useServiceWorker — Task 4.1.5: platform checks for the Workbox service
 * worker registration performed by `<OfflineReady>`.
 *
 * Keeping the predicates pure makes them testable in happy-dom, where the
 * service worker API and secure-context flags can be stubbed at will.
 */

/** True when the browser can register a service worker on this origin. */
export function isServiceWorkerSupported(
  nav: Pick<Navigator, "serviceWorker"> | undefined = typeof navigator !==
  "undefined"
    ? (navigator as Pick<Navigator, "serviceWorker">)
    : undefined,
  // Only an explicit `false` is insecure; happy-dom and some test/embedded
  // environments leave isSecureContext undefined.
  secureContext: boolean = typeof window === "undefined" ||
    window.isSecureContext !== false
): boolean {
  return secureContext && Boolean(nav?.serviceWorker);
}

/**
 * Registration is a progressive enhancement: it needs a supported browser,
 * and (when Vite exposes the flag) a production build — dev builds do not
 * emit a service worker.
 */
export function shouldRegisterServiceWorker(
  supported = isServiceWorkerSupported(),
  production: boolean = (import.meta as unknown as { env?: { PROD?: boolean } })
    .env?.PROD ?? true
): boolean {
  return supported && production;
}
