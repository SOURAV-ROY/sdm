/** Type declarations for Vite's import.meta.env. */

interface ImportMetaEnv {
  BASE_URL: string;
  PROD: boolean;
}

interface ImportMeta {
  env: ImportMetaEnv;
}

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

/** Wildcard shim so tsc accepts .vue SFC imports (runtime handled by Vite). */

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<
    Record<string, never>,
    Record<string, never>,
    unknown
  >;
  export default component;
}

/** Type declaration for vitepress-plugin-mermaid's Vue component. */

declare module "vitepress-plugin-mermaid/Mermaid.vue" {
  import type { Component } from "vue";
  const component: Component;
  export default component;
}
