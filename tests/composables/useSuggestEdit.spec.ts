/**
 * Unit tests for useSuggestEdit composable — Task 3.1.8.
 *
 * Run with:  npx vitest run tests/composables/useSuggestEdit.spec.ts
 *
 * Covers:
 *   • GITHUB_REPO / GITHUB_EDIT_BRANCH constants
 *   • normalizeSourcePath — separators, prefixes, fragments
 *   • isSourceMarkdownPath
 *   • encodeSourcePath — per-segment encoding
 *   • buildGitHubEditUrl — full URL, overrides, empty input
 *   • buildSuggestEditInfo — view model
 *   • useSuggestEdit — reactive recompute
 */

import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  GITHUB_EDIT_BRANCH,
  GITHUB_REPO,
  buildGitHubEditUrl,
  buildSuggestEditInfo,
  encodeSourcePath,
  isSourceMarkdownPath,
  normalizeSourcePath,
  useSuggestEdit,
} from "../../.vitepress/theme/composables/useSuggestEdit";

describe("constants", () => {
  it("points at the canonical repo and deployed branch", () => {
    expect(GITHUB_REPO).toBe("SOURAV-ROY/sdm");
    expect(GITHUB_EDIT_BRANCH).toBe("sourav");
  });
});

describe("normalizeSourcePath", () => {
  it("passes through a normal VitePress filePath", () => {
    expect(normalizeSourcePath("01-foundations/networking.md")).toBe(
      "01-foundations/networking.md"
    );
  });

  it("converts Windows separators to forward slashes", () => {
    expect(normalizeSourcePath("01-foundations\\networking.md")).toBe(
      "01-foundations/networking.md"
    );
  });

  it("strips scheme+host, leading ./ or /, duplicate and trailing slashes", () => {
    expect(normalizeSourcePath("https://x.com/01-foundations/a.md")).toBe(
      "01-foundations/a.md"
    );
    expect(normalizeSourcePath("./01-foundations/a.md")).toBe(
      "01-foundations/a.md"
    );
    expect(normalizeSourcePath("/01-foundations//a.md/")).toBe(
      "01-foundations/a.md"
    );
  });

  it("handles empty and fragment-only input", () => {
    expect(normalizeSourcePath("")).toBe("");
    expect(normalizeSourcePath("   ")).toBe("");
    expect(normalizeSourcePath(undefined as unknown as string)).toBe("");
  });
});

describe("isSourceMarkdownPath", () => {
  it("accepts any non-empty normalized path", () => {
    expect(isSourceMarkdownPath("index.md")).toBe(true);
    expect(isSourceMarkdownPath("a/b.md")).toBe(true);
  });

  it("rejects empty input", () => {
    expect(isSourceMarkdownPath("")).toBe(false);
    expect(isSourceMarkdownPath("   ")).toBe(false);
  });
});

describe("encodeSourcePath", () => {
  it("encodes each segment while preserving slashes", () => {
    expect(
      encodeSourcePath("07-real-world-systems/url shortener/README.md")
    ).toBe("07-real-world-systems/url%20shortener/README.md");
  });

  it("encodes reserved characters in a segment", () => {
    expect(encodeSourcePath("a/b#c.md")).toBe("a/b%23c.md");
  });

  it("returns an empty string for empty input", () => {
    expect(encodeSourcePath("")).toBe("");
  });
});

describe("buildGitHubEditUrl", () => {
  it("builds the expected GitHub edit URL", () => {
    expect(buildGitHubEditUrl("01-foundations/networking.md")).toBe(
      "https://github.com/SOURAV-ROY/sdm/edit/sourav/01-foundations/networking.md"
    );
  });

  it("handles index.md and nested README paths", () => {
    expect(buildGitHubEditUrl("index.md")).toBe(
      "https://github.com/SOURAV-ROY/sdm/edit/sourav/index.md"
    );
    expect(
      buildGitHubEditUrl("07-real-world-systems/url-shortener/README.md")
    ).toBe(
      "https://github.com/SOURAV-ROY/sdm/edit/sourav/07-real-world-systems/url-shortener/README.md"
    );
  });

  it("honours repo and branch overrides", () => {
    expect(
      buildGitHubEditUrl("a.md", { repo: "owner/other", branch: "main" })
    ).toBe("https://github.com/owner/other/edit/main/a.md");
  });

  it("encodes spaces in the source path", () => {
    expect(buildGitHubEditUrl("01-foundations/my file.md")).toBe(
      "https://github.com/SOURAV-ROY/sdm/edit/sourav/01-foundations/my%20file.md"
    );
  });

  it("returns an empty string when the path is empty", () => {
    expect(buildGitHubEditUrl("")).toBe("");
    expect(buildGitHubEditUrl("   ")).toBe("");
  });

  it("returns an empty string when repo or branch is blank", () => {
    expect(buildGitHubEditUrl("a.md", { repo: "" })).toBe("");
    expect(buildGitHubEditUrl("a.md", { branch: "" })).toBe("");
  });
});

describe("buildSuggestEditInfo", () => {
  it("returns url, normalized filePath and a descriptive label", () => {
    const info = buildSuggestEditInfo("01-foundations/networking.md");
    expect(info.filePath).toBe("01-foundations/networking.md");
    expect(info.url).toContain("/edit/sourav/01-foundations/networking.md");
    expect(info.label).toContain("01-foundations/networking.md");
    expect(info.label).toContain("GitHub");
  });

  it("returns empty fields for an empty path", () => {
    expect(buildSuggestEditInfo("")).toEqual({
      url: "",
      filePath: "",
      label: "",
    });
  });
});

describe("useSuggestEdit", () => {
  it("derives info and recomputes when the path changes", async () => {
    const path = ref("index.md");
    const info = useSuggestEdit(() => path.value);

    expect(info.value.filePath).toBe("index.md");
    expect(info.value.url).toContain("/edit/sourav/index.md");

    path.value = "02-scalability/README.md";
    await Promise.resolve();
    expect(info.value.filePath).toBe("02-scalability/README.md");
    expect(info.value.url).toContain("/edit/sourav/02-scalability/README.md");
  });

  it("returns an empty url when the path becomes empty", async () => {
    const path = ref("a.md");
    const info = useSuggestEdit(() => path.value);
    path.value = "";
    await Promise.resolve();
    expect(info.value.url).toBe("");
  });
});
