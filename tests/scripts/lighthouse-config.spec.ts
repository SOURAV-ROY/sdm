import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const config = JSON.parse(
  readFileSync(join(ROOT, ".lighthouserc.json"), "utf8")
);
const packageJson = JSON.parse(
  readFileSync(join(ROOT, "package.json"), "utf8")
);

describe("Task 4.1.1 — Lighthouse CI configuration", () => {
  it("audits the built home page three times", () => {
    expect(config.ci.collect.staticDistDir).toBe(".vitepress/dist");
    expect(config.ci.collect.url).toEqual(["http://localhost/"]);
    expect(config.ci.collect.numberOfRuns).toBe(3);
  });

  it("requires perfect performance and accessibility scores", () => {
    expect(config.ci.assert.assertions["categories:performance"]).toEqual([
      "error",
      { minScore: 1 },
    ]);
    expect(config.ci.assert.assertions["categories:accessibility"]).toEqual([
      "error",
      { minScore: 1 },
    ]);
  });

  it("uses local report storage and exposes lhci autorun as an npm script", () => {
    expect(config.ci.upload).toEqual({
      target: "filesystem",
      outputDir: ".lighthouseci/reports",
    });
    expect(packageJson.scripts.lighthouse).toBe("lhci autorun");
  });
});
