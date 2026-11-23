import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const config = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));

describe("Task 4.1.10 — Vercel edge delivery", () => {
  it("uses Vercel's schema for configuration validation", () => {
    expect(config.$schema).toBe("https://openapi.vercel.sh/vercel.json");
  });

  it("varies responses by accepted content encoding", () => {
    const catchAll = config.headers.find(
      (rule: { source: string }) => rule.source === "/(.*)"
    );
    expect(catchAll).toBeDefined();
    expect(catchAll.headers).toContainEqual({
      key: "Vary",
      value: "Accept-Encoding",
    });
  });

  it("leaves compression and HTTP protocol negotiation to Vercel's edge", () => {
    const configuredHeaders = config.headers.flatMap(
      (rule: { headers: Array<{ key: string; value: string }> }) => rule.headers
    );
    expect(
      configuredHeaders.some(
        ({ key }: { key: string }) => key.toLowerCase() === "content-encoding"
      )
    ).toBe(false);
    expect(config).not.toHaveProperty("http3");
    expect(config).not.toHaveProperty("brotli");
  });
});
