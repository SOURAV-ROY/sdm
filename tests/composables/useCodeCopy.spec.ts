/**
 * Unit tests for useCodeCopy composable — Task 3.1.7.
 *
 * Run with:  npx vitest run tests/composables/useCodeCopy.spec.ts
 *
 * Covers:
 *   • COPYABLE_LANGUAGES / extractCodeLanguage / isCopyableLanguage
 *   • escapeHtmlAttribute / buildCodeCopyMarkup / injectCodeCopyButton
 *   • copyTextToClipboard — async API, rejection fallback, execCommand
 *   • useCodeCopy — 3-state machine, aria status text, cooldown, reset
 */

import { describe, expect, it, vi, afterEach } from "vitest";
import {
  COPYABLE_LANGUAGES,
  COPY_STATE_COOLDOWN_MS,
  buildCodeCopyMarkup,
  copyTextToClipboard,
  escapeHtmlAttribute,
  extractCodeLanguage,
  injectCodeCopyButton,
  isCopyableLanguage,
  useCodeCopy,
} from "../../.vitepress/theme/composables/useCodeCopy";

function mockClipboard(impl: (text: string) => Promise<void> | void) {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: vi.fn((text: string) => Promise.resolve(impl(text))),
    },
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("COPYABLE_LANGUAGES", () => {
  it("is frozen and covers js/ts/py/go plus repo-used long aliases", () => {
    expect(Object.isFrozen(COPYABLE_LANGUAGES)).toBe(true);
    for (const lang of [
      "js",
      "javascript",
      "ts",
      "typescript",
      "tsx",
      "py",
      "python",
      "go",
    ]) {
      expect(COPYABLE_LANGUAGES).toContain(lang);
    }
  });

  it("does not include prose/diagram languages", () => {
    for (const lang of ["mermaid", "text", "txt", "json", "bash"]) {
      expect(COPYABLE_LANGUAGES).not.toContain(lang);
    }
  });
});

describe("extractCodeLanguage", () => {
  it("extracts plain short and long language names", () => {
    expect(extractCodeLanguage("js")).toBe("js");
    expect(extractCodeLanguage("typescript")).toBe("typescript");
    expect(extractCodeLanguage("python")).toBe("python");
    expect(extractCodeLanguage("go")).toBe("go");
  });

  it("lowercases and trims the info string", () => {
    expect(extractCodeLanguage("  JavaScript  ")).toBe("javascript");
    expect(extractCodeLanguage("TS")).toBe("ts");
  });

  it("ignores VitePress line-highlight and title markers", () => {
    expect(extractCodeLanguage("js{1,3}")).toBe("js");
    expect(extractCodeLanguage('ts title="Example"')).toBe("ts");
    expect(extractCodeLanguage("python{2} active")).toBe("python");
  });

  it("returns an empty string for untagged fences", () => {
    expect(extractCodeLanguage("")).toBe("");
    expect(extractCodeLanguage("   ")).toBe("");
    expect(extractCodeLanguage(undefined as unknown as string)).toBe("");
  });
});

describe("isCopyableLanguage", () => {
  it("accepts every target language case-insensitively", () => {
    for (const lang of COPYABLE_LANGUAGES) {
      expect(isCopyableLanguage(lang)).toBe(true);
      expect(isCopyableLanguage(lang.toUpperCase())).toBe(true);
    }
  });

  it("rejects non-code languages and empty input", () => {
    expect(isCopyableLanguage("mermaid")).toBe(false);
    expect(isCopyableLanguage("json")).toBe(false);
    expect(isCopyableLanguage("")).toBe(false);
  });
});

describe("escapeHtmlAttribute / buildCodeCopyMarkup", () => {
  it("escapes all four HTML attribute metacharacters", () => {
    expect(escapeHtmlAttribute(`a&b"c<d>e`)).toBe("a&amp;b&quot;c&lt;d&gt;e");
  });

  it("embeds escaped source and language into the component tag", () => {
    const markup = buildCodeCopyMarkup('const x = "hi";\nif (a < b) {}', "js");
    expect(markup).toContain("<CodeCopyButton");
    expect(markup).toContain('lang="js"');
    expect(markup).toContain("&quot;hi&quot;");
    expect(markup).toContain("a &lt; b");
    expect(markup).toContain("</CodeCopyButton>");
    expect(markup).not.toContain('class="copy"');
  });
});

describe("injectCodeCopyButton", () => {
  const builtIn =
    '<div class="language-js vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">js</span><pre class="vp-code"><code>x</code></pre></div>';

  it("replaces the built-in button for target languages", () => {
    const result = injectCodeCopyButton(builtIn, "const x = 1;", "js");
    expect(result).toContain("<CodeCopyButton");
    expect(result).toContain('code="const x = 1;"');
    expect(result).not.toContain('class="copy"');
    expect(result).toContain('class="language-js vp-adaptive-theme"');
    expect(result).toContain('<pre class="vp-code">');
  });

  it("leaves other languages untouched (built-in button remains)", () => {
    const jsonHtml = builtIn.replace("language-js", "language-json");
    expect(injectCodeCopyButton(jsonHtml, "{}", "json")).toBe(jsonHtml);
  });

  it("is a no-op when the built-in button is missing", () => {
    const noButton = builtIn.replace(
      '<button title="Copy Code" class="copy"></button>',
      ""
    );
    expect(injectCodeCopyButton(noButton, "x", "go")).toBe(noButton);
  });

  it("is a no-op for non-string HTML input", () => {
    expect(
      injectCodeCopyButton(undefined as unknown as string, "x", "go")
    ).toBe(undefined);
  });
});

describe("copyTextToClipboard", () => {
  it("writes the exact text through navigator.clipboard", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    await expect(copyTextToClipboard("const a = 1;")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("const a = 1;");
  });

  it("falls back to a textarea when the clipboard write rejects", async () => {
    mockClipboard(() => Promise.reject(new Error("denied")));
    const execCommand = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });

    await expect(copyTextToClipboard("fallback code")).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("returns false when neither clipboard nor execCommand succeeds", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: () => false,
    });

    await expect(copyTextToClipboard("x")).resolves.toBe(false);
  });
});

describe("useCodeCopy", () => {
  it("starts idle with no status message", () => {
    const { copyState, statusMessage } = useCodeCopy();
    expect(copyState.value).toBe("idle");
    expect(statusMessage.value).toBe("");
  });

  it("moves to 'copied' with an aria status on success", async () => {
    mockClipboard(() => undefined);
    const { copyState, statusMessage, copy } = useCodeCopy();

    await copy("hello");
    expect(copyState.value).toBe("copied");
    expect(statusMessage.value).toBe("Code copied to clipboard.");
  });

  it("moves to 'error' with a manual-copy hint on failure", async () => {
    mockClipboard(() => Promise.reject(new Error("no")));
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: () => false,
    });
    const { copyState, statusMessage, copy } = useCodeCopy();

    await copy("hello");
    expect(copyState.value).toBe("error");
    expect(statusMessage.value).toContain("Could not copy code");
  });

  it("resets to idle after the cooldown", async () => {
    vi.useFakeTimers();
    mockClipboard(() => undefined);
    const { copyState, statusMessage, copy } = useCodeCopy();

    await copy("hello");
    expect(copyState.value).toBe("copied");

    vi.advanceTimersByTime(COPY_STATE_COOLDOWN_MS - 1);
    expect(copyState.value).toBe("copied");

    vi.advanceTimersByTime(1);
    expect(copyState.value).toBe("idle");
    expect(statusMessage.value).toBe("");
  });

  it("reset() clears a pending cooldown immediately", async () => {
    vi.useFakeTimers();
    mockClipboard(() => undefined);
    const { copyState, reset, copy } = useCodeCopy();

    await copy("hello");
    reset();
    vi.advanceTimersByTime(COPY_STATE_COOLDOWN_MS + 100);
    expect(copyState.value).toBe("idle");
  });

  it("a second copy replaces the first cooldown timer", async () => {
    vi.useFakeTimers();
    mockClipboard(() => undefined);
    const { copyState, copy } = useCodeCopy();

    await copy("first");
    vi.advanceTimersByTime(1000);
    await copy("second");
    vi.advanceTimersByTime(1000);
    expect(copyState.value).toBe("copied");

    vi.advanceTimersByTime(COPY_STATE_COOLDOWN_MS - 1000);
    expect(copyState.value).toBe("idle");
  });
});
