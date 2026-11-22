/** Type declarations for vite-plugin-PWA's virtual module. */

declare module "virtual:pwa-register" {
  interface RegisterSWOptions {
    immediate?: boolean;
    manifestVersion?: number | string;
    onRegistered?: (
      registration: ServiceWorkerRegistration | undefined
    ) => void;
    onRegisterError?: (error: unknown) => void;
    onOfflineReady?: () => void;
    onNeedRefresh?: () => void;
  }

  export function registerSW(
    options?: RegisterSWOptions
  ): (() => Promise<void> | void) | undefined;
}
