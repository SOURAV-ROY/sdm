import { ref, type Ref } from "vue";

/**
 * useCodeCopy — Task 3.1.7: accessible copy buttons on code blocks.
 *
 * VitePress already injects a bare `<button class="copy">` into every fenced
 * code block, but it is hover-only, has no accessible name, and announces
 * nothing to screen readers. This module provides:
 *
 *   • The set of "real code" languages the task targets (js/ts/py/go + the
 *     longer aliases actually used in this repo's Markdown).
 *   • Pure helpers used by `config.ts` to replace VitePress's bare button with
 *     an accessible `<CodeCopyButton>` for those languages only.
 *   • A clipboard helper with a textarea fallback and a 3-state UI model,
 *     matching the pattern used by `<MathFormula>` and `<MermaidToolbar>`.
 *
 * Everything here is SSR-safe: no browser globals are touched at module load.
 */

/** Languages that get the enhanced copy button (short + repo-used long forms). */
export const COPYABLE_LANGUAGES: readonly string[] = Object.freeze([
  "js",
  "javascript",
  "jsx",
  "ts",
  "typescript",
  "tsx",
  "py",
  "python",
  "go",
]);

export type CopyState = "idle" | "copied" | "error";

/** How long the "Copied" / "Failed" feedback stays visible. */
export const COPY_STATE_COOLDOWN_MS = 1800;

/**
 * Extract a lowercase language name from a markdown-it fence info string.
 * Handles VitePress line-highlight markers (`js{1,3}`), titles (`js title="x"`)
 * and empty/untagged fences.
 */
export function extractCodeLanguage(info: string): string {
  const raw = String(info ?? "")
    .trim()
    .split(/\s+/)[0];
  if (!raw) return "";
  return raw
    .replace(/[{=].*$/, "")
    .replace(/[^a-z0-9+#-]/gi, "")
    .toLowerCase();
}

/** Whether a language should receive the enhanced copy button. */
export function isCopyableLanguage(lang: string): boolean {
  return COPYABLE_LANGUAGES.includes(lang.toLowerCase());
}

/** Escape a value for safe interpolation into a double-quoted HTML attribute. */
export function escapeHtmlAttribute(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Build the component markup injected in place of VitePress's bare button. */
export function buildCodeCopyMarkup(code: string, lang: string): string {
  return `<CodeCopyButton code="${escapeHtmlAttribute(
    code
  )}" lang="${escapeHtmlAttribute(lang)}"></CodeCopyButton>`;
}

/**
 * Replace VitePress's built-in `<button class="copy">` with the accessible
 * component for copyable languages. Returns the original HTML untouched when
 * the language is not targeted or the built-in button was not found — the
 * built-in button therefore remains a safe fallback.
 */
export function injectCodeCopyButton(
  html: string,
  code: string,
  lang: string
): string {
  if (!isCopyableLanguage(lang) || typeof html !== "string") return html;
  return html.replace(
    /<button[^>]*class="copy"[^>]*><\/button>/,
    buildCodeCopyMarkup(code, lang)
  );
}

/**
 * Copy text using the async Clipboard API, falling back to a hidden textarea
 * for non-secure contexts and older browsers. Returns whether it succeeded.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea path below.
  }

  if (typeof document === "undefined") return false;

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "absolute";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    const ok =
      typeof document.execCommand === "function"
        ? document.execCommand("copy")
        : false;
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export interface UseCodeCopyReturn {
  copyState: Ref<CopyState>;
  statusMessage: Ref<string>;
  copy: (code: string) => Promise<void>;
  reset: () => void;
}

/**
 * Reactive 3-state copy machine. The status string is meant for an
 * `aria-live="polite"` region; the timer is cleared on every new copy.
 */
export function useCodeCopy(): UseCodeCopyReturn {
  const copyState = ref<CopyState>("idle");
  const timer = ref<ReturnType<typeof setTimeout> | null>(null);

  const statusMessage = ref("");

  function reset(): void {
    if (timer.value) clearTimeout(timer.value);
    timer.value = null;
    copyState.value = "idle";
    statusMessage.value = "";
  }

  async function copy(code: string): Promise<void> {
    const ok = await copyTextToClipboard(code);
    copyState.value = ok ? "copied" : "error";
    statusMessage.value = ok
      ? "Code copied to clipboard."
      : "Could not copy code. Select it and copy manually.";

    if (timer.value) clearTimeout(timer.value);
    timer.value = setTimeout(reset, COPY_STATE_COOLDOWN_MS);
  }

  return { copyState, statusMessage, copy, reset };
}
