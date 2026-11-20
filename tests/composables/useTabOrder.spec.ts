import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  FOCUSABLE_SELECTOR,
  auditTabOrder,
  collectTabOrder,
  expectedTabSequence,
  getTabIndex,
  isHiddenFromTabOrder,
  isNaturalTabOrder,
  isTabbable,
} from "../../.vitepress/theme/composables/useTabOrder";

describe("useTabOrder — helpers", () => {
  it("reads explicit and implicit tabindex", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<button id="b">B</button><a id="a" href="/">A</a><div id="d" tabindex="0">D</div><div id="e" tabindex="-1">E</div><p id="p">P</p>';
    expect(getTabIndex(root.querySelector("#b")!)).toBe(0);
    expect(getTabIndex(root.querySelector("#a")!)).toBe(0);
    expect(getTabIndex(root.querySelector("#d")!)).toBe(0);
    expect(getTabIndex(root.querySelector("#e")!)).toBe(-1);
    expect(getTabIndex(root.querySelector("#p")!)).toBeNull();
  });

  it("detects hidden focusable elements", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <button id="visible">V</button>
      <button id="hidden" hidden>H</button>
      <div aria-hidden="true"><button id="aria">A</button></div>
      <button id="styled" style="display:none">S</button>
      <button id="invisible" style="visibility:hidden">I</button>
    `;
    expect(isHiddenFromTabOrder(root.querySelector("#visible")!)).toBe(false);
    for (const id of ["hidden", "aria", "styled", "invisible"]) {
      expect(isHiddenFromTabOrder(root.querySelector(`#${id}`)!)).toBe(true);
    }
  });

  it("collects tabbable elements in DOM order", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <button id="one">1</button>
      <div id="skip" tabindex="-1">skip</div>
      <input id="two" />
      <button id="three" disabled>3</button>
      <div id="custom" role="button" tabindex="0">4</div>
    `;
    const ids = collectTabOrder(root).map((el) => el.id);
    expect(ids).toEqual(["one", "two", "custom"]);
    expect(isTabbable(root.querySelector("#skip")!)).toBe(false);
    expect(isTabbable(root.querySelector("#three")!)).toBe(false);
  });

  it("keeps SVG custom controls in the tab order", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<svg><g role="button" tabindex="0" aria-label="Server A"></g></svg>';
    expect(collectTabOrder(root)).toHaveLength(1);
  });

  it("flags positive tabindex", () => {
    const root = document.createElement("div");
    root.innerHTML = '<button tabindex="3">Jump</button>';
    const issues = auditTabOrder(root);
    expect(issues).toHaveLength(1);
    expect(issues[0].description).toContain("positive tabindex");
    expect(isNaturalTabOrder(root)).toBe(false);
  });

  it("flags tabbable elements hidden from assistive tech", () => {
    const root = document.createElement("div");
    root.innerHTML = '<div aria-hidden="true"><button>Hidden</button></div>';
    const issues = auditTabOrder(root);
    expect(issues).toHaveLength(1);
    expect(issues[0].description).toContain("hidden");
  });

  it("accepts a clean DOM and handles a null root", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<button>A</button><a href="/">B</a><div tabindex="0">C</div>';
    expect(auditTabOrder(root)).toEqual([]);
    expect(auditTabOrder(null)).toEqual([]);
    expect(collectTabOrder(null as unknown as ParentNode)).toEqual([]);
    expect(isNaturalTabOrder(null)).toBe(true);
  });

  it("exposes the focusable selector and expected sequence helper", () => {
    expect(FOCUSABLE_SELECTOR).toContain("button:not([disabled])");
    const a = document.createElement("button");
    const b = document.createElement("button");
    expect(expectedTabSequence([a, b])).toEqual([a, b]);
  });
});

describe("Task 3.3.5 — source guard", () => {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const THEME = join(ROOT, ".vitepress/theme");

  function sources(): Array<{ path: string; source: string }> {
    const files: Array<{ path: string; source: string }> = [];
    const visit = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const absolute = join(dir, entry);
        if (statSync(absolute).isDirectory()) visit(absolute);
        else if (/\.(vue|css|ts)$/.test(entry)) {
          files.push({
            path: relative(ROOT, absolute).replace(/\\/g, "/"),
            source: readFileSync(absolute, "utf8"),
          });
        }
      }
    };
    visit(THEME);
    return files;
  }

  it("has no positive tabindex anywhere in the theme", () => {
    const offenders = sources().flatMap((file) => {
      const matches = file.source.match(/tabindex\s*=\s*["']?\s*[1-9]\d*/gi);
      return (matches ?? []).map((value) => `${file.path}: ${value}`);
    });
    expect(offenders).toEqual([]);
  });

  it("pairs every outline:none with a focus-visible style in the same file", () => {
    const offenders = sources()
      .filter((file) => /\boutline\s*:\s*(none|0)\b/i.test(file.source))
      .filter((file) => !/:focus(-visible)?[^{]*\{/i.test(file.source))
      .map((file) => file.path);
    expect(offenders).toEqual([]);
  });
});
