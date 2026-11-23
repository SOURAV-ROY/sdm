/** Test-only stand-in for vite-plugin-pwa's virtual module. */
export function registerSW(): () => Promise<void> {
  return async () => {};
}
