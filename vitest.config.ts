import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Vitest configuration for the System Design Mastery doc site.
 *
 *   • `happy-dom` env — provides `window`, `document`, `localStorage`,
 *     `matchMedia`, `IntersectionObserver` shims for component tests.
 *   • Vue plugin — so `.vue` SFCs can be imported directly in tests.
 *   • Path alias `@theme` — resolves `.vitepress/theme/` cleanly.
 *
 * Run a single file:  npx vitest run tests/composables/useProgress.spec.ts
 * Run everything:     npx vitest run
 * Watch mode:         npx vitest
 */
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@theme": path.resolve(__dirname, ".vitepress/theme"),
      // Task 4.1.5: vite-plugin-pwa's virtual module only exists in builds.
      "virtual:pwa-register": path.resolve(
        __dirname,
        "tests/stubs/pwa-register.ts"
      ),
    },
  },
  test: {
    environment: "happy-dom",
    globals: false,
    include: ["tests/**/*.spec.ts", "tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // Coverage thresholds — enforced in CI via `test:coverage`.
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: [
        ".vitepress/theme/components/**/*.{ts,vue}",
        ".vitepress/theme/composables/**/*.ts",
      ],
      exclude: [".vitepress/theme/index.ts", "**/*.d.ts"],
      thresholds: {
        lines: 70,
        functions: 70,
        statements: 70,
        branches: 60,
      },
    },
    // Test isolation — each spec gets its own module registry.
    isolate: true,
    // Use the source maps for stack traces.
    server: {
      sourcemap: "inline",
    },
  },
});
