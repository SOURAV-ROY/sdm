import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACTIVATION_KEYS,
  DEFAULT_ROVING_SELECTOR,
  NATIVE_INTERACTIVE_TAGS,
  ROVING_KEYS,
  activateOnKeydown,
  auditKeyboardEquivalents,
  handleRovingKeydown,
  isActivationKey,
  resolveRovingIndex,
  rovingNavigationForKey,
  type KeyboardIssue,
} from "../../.vitepress/theme/composables/useVizKeyboard";

function keyEvent(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
}

const mounted: HTMLElement[] = [];
function container(html: string): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  document.body.appendChild(el);
  mounted.push(el);
  return el;
}

afterEach(() => {
  mounted.splice(0).forEach((el) => el.remove());
});

describe("useVizKeyboard — manifests", () => {
  it("exposes the Enter/Space activation keys as a frozen list", () => {
    expect(Object.isFrozen(ACTIVATION_KEYS)).toBe(true);
    expect([...ACTIVATION_KEYS]).toEqual(["Enter", " ", "Spacebar"]);
  });

  it("maps every APG navigation key to a direction", () => {
    expect(Object.isFrozen(ROVING_KEYS)).toBe(true);
    expect(ROVING_KEYS.ArrowRight).toBe("next");
    expect(ROVING_KEYS.ArrowDown).toBe("next");
    expect(ROVING_KEYS.ArrowLeft).toBe("previous");
    expect(ROVING_KEYS.ArrowUp).toBe("previous");
    expect(ROVING_KEYS.Home).toBe("first");
    expect(ROVING_KEYS.End).toBe("last");
  });

  it("uses the ARIA tab/radio selector by default", () => {
    expect(DEFAULT_ROVING_SELECTOR).toBe('[role="tab"], [role="radio"]');
  });

  it("lists native interactive tags that need no extra tabindex", () => {
    expect(Object.isFrozen(NATIVE_INTERACTIVE_TAGS)).toBe(true);
    expect(NATIVE_INTERACTIVE_TAGS).toEqual([
      "BUTTON",
      "INPUT",
      "SELECT",
      "TEXTAREA",
      "A",
    ]);
  });
});

describe("useVizKeyboard — isActivationKey", () => {
  it("recognises Enter, Space and the legacy Spacebar key", () => {
    expect(isActivationKey("Enter")).toBe(true);
    expect(isActivationKey(" ")).toBe(true);
    expect(isActivationKey("Spacebar")).toBe(true);
  });

  it("rejects navigation/typing keys and empty input", () => {
    for (const key of ["ArrowRight", "Tab", "Escape", "a", "", "Enter "]) {
      expect(isActivationKey(key)).toBe(false);
    }
    expect(isActivationKey(undefined as unknown as string)).toBe(false);
  });
});

describe("useVizKeyboard — activateOnKeydown", () => {
  it("activates custom buttons on Enter and Space and prevents scrolling", () => {
    const onActivate = vi.fn();
    const enter = keyEvent("Enter");
    const space = keyEvent(" ");

    expect(activateOnKeydown(enter, onActivate)).toBe(true);
    expect(activateOnKeydown(space, onActivate)).toBe(true);
    expect(onActivate).toHaveBeenCalledTimes(2);
    expect(enter.defaultPrevented).toBe(true);
    expect(space.defaultPrevented).toBe(true);
  });

  it("ignores unrelated keys without preventing their default", () => {
    const onActivate = vi.fn();
    const event = keyEvent("ArrowDown");

    expect(activateOnKeydown(event, onActivate)).toBe(false);
    expect(onActivate).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it("ignores Ctrl/Alt/Meta-modified activations", () => {
    const onActivate = vi.fn();
    for (const init of [
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
    ]) {
      expect(activateOnKeydown(keyEvent("Enter", init), onActivate)).toBe(
        false
      );
    }
    expect(onActivate).not.toHaveBeenCalled();
  });

  it("swallows key-repeat by default but honours allowRepeat", () => {
    const onActivate = vi.fn();
    const repeated = keyEvent("Enter", { repeat: true });

    expect(activateOnKeydown(repeated, onActivate)).toBe(true);
    expect(onActivate).not.toHaveBeenCalled();

    expect(
      activateOnKeydown(keyEvent("Enter", { repeat: true }), onActivate, {
        allowRepeat: true,
      })
    ).toBe(true);
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it("can leave the browser default untouched", () => {
    const event = keyEvent(" ");
    activateOnKeydown(event, () => {}, { preventDefault: false });
    expect(event.defaultPrevented).toBe(false);
  });
});

describe("useVizKeyboard — roving navigation helpers", () => {
  it("maps keys to directions and returns null for unrelated keys", () => {
    expect(rovingNavigationForKey("ArrowRight")).toBe("next");
    expect(rovingNavigationForKey("ArrowLeft")).toBe("previous");
    expect(rovingNavigationForKey("Home")).toBe("first");
    expect(rovingNavigationForKey("End")).toBe("last");
    expect(rovingNavigationForKey("Tab")).toBeNull();
    expect(rovingNavigationForKey("Enter")).toBeNull();
    expect(rovingNavigationForKey("")).toBeNull();
  });

  it("wraps next/previous navigation in both directions", () => {
    expect(resolveRovingIndex(0, 4, "next")).toBe(1);
    expect(resolveRovingIndex(3, 4, "next")).toBe(0);
    expect(resolveRovingIndex(0, 4, "previous")).toBe(3);
    expect(resolveRovingIndex(2, 4, "previous")).toBe(1);
  });

  it("resolves Home/End and guards invalid input", () => {
    expect(resolveRovingIndex(2, 4, "first")).toBe(0);
    expect(resolveRovingIndex(2, 4, "last")).toBe(3);
    expect(resolveRovingIndex(-5, 4, "next")).toBe(1);
    expect(resolveRovingIndex(99, 4, "next")).toBe(1);
    expect(resolveRovingIndex(1.5, 4, "previous")).toBe(3);
    expect(resolveRovingIndex(0, 0, "next")).toBe(-1);
    expect(resolveRovingIndex(0, -2, "next")).toBe(-1);
    expect(resolveRovingIndex(0, Number.NaN, "next")).toBe(-1);
    expect(resolveRovingIndex(0, 4, "unknown" as "next")).toBe(0);
  });
});

describe("useVizKeyboard — handleRovingKeydown", () => {
  it("selects the next item, prevents default and moves focus", () => {
    const root = container(`
      <div role="tablist">
        <button role="tab" aria-selected="true">A</button>
        <button role="tab" aria-selected="false">B</button>
        <button role="tab" aria-selected="false">C</button>
      </div>
    `);
    const list = root.firstElementChild as HTMLElement;
    const onSelect = vi.fn();

    expect(
      handleRovingKeydown(keyEvent("ArrowRight"), {
        container: list,
        currentIndex: 0,
        count: 3,
        onSelect,
      })
    ).toBe(true);

    expect(onSelect).toHaveBeenCalledWith(1);
    expect(document.activeElement).toBe(list.querySelectorAll("button")[1]);
  });

  it("wraps around with ArrowLeft from the first item", () => {
    const onSelect = vi.fn();
    handleRovingKeydown(keyEvent("ArrowLeft"), {
      currentIndex: 0,
      count: 3,
      onSelect,
    });
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it("supports Home and End", () => {
    const end = vi.fn();
    const home = vi.fn();
    handleRovingKeydown(keyEvent("End"), {
      currentIndex: 1,
      count: 5,
      onSelect: end,
    });
    handleRovingKeydown(keyEvent("Home"), {
      currentIndex: 1,
      count: 5,
      onSelect: home,
    });
    expect(end).toHaveBeenCalledWith(4);
    expect(home).toHaveBeenCalledWith(0);
  });

  it("ignores non-navigation and modified keys", () => {
    const onSelect = vi.fn();
    expect(
      handleRovingKeydown(keyEvent("Enter"), {
        currentIndex: 0,
        count: 3,
        onSelect,
      })
    ).toBe(false);
    expect(
      handleRovingKeydown(keyEvent("ArrowRight", { ctrlKey: true }), {
        currentIndex: 0,
        count: 3,
        onSelect,
      })
    ).toBe(false);
    expect(
      handleRovingKeydown(keyEvent("ArrowRight", { shiftKey: true }), {
        currentIndex: 0,
        count: 3,
        onSelect,
      })
    ).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("handles an empty group without selecting anything", () => {
    const onSelect = vi.fn();
    const event = keyEvent("ArrowRight");
    expect(
      handleRovingKeydown(event, {
        currentIndex: 0,
        count: 0,
        onSelect,
      })
    ).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("honours a custom item selector and skips focus when disabled", () => {
    const root = container(`
      <div role="radiogroup">
        <span class="opt" role="radio">A</span>
        <span class="opt" role="radio">B</span>
      </div>
    `);
    const group = root.firstElementChild as HTMLElement;
    const onSelect = vi.fn();

    handleRovingKeydown(keyEvent("ArrowRight"), {
      container: group,
      itemSelector: ".opt",
      focus: false,
      currentIndex: 0,
      count: 2,
      onSelect,
    });

    expect(onSelect).toHaveBeenCalledWith(1);
    expect(document.activeElement).not.toBe(group.querySelectorAll(".opt")[1]);
  });

  it("falls back to event.currentTarget when no container ref is given", () => {
    const root = container(`
      <div role="tablist">
        <button role="tab">A</button>
        <button role="tab">B</button>
      </div>
    `);
    const list = root.firstElementChild as HTMLElement;
    list.addEventListener("keydown", (event) => {
      handleRovingKeydown(event, {
        currentIndex: 0,
        count: 2,
        onSelect: vi.fn(),
      });
    });

    list.dispatchEvent(keyEvent("ArrowRight"));
    expect(document.activeElement).toBe(list.querySelectorAll("button")[1]);
  });
});

describe("useVizKeyboard — auditKeyboardEquivalents", () => {
  it("returns no issues for an empty or missing root", () => {
    expect(auditKeyboardEquivalents(null)).toEqual([]);
    expect(auditKeyboardEquivalents(container("<p>no controls</p>"))).toEqual(
      []
    );
  });

  it("accepts native buttons/inputs with ARIA roles", () => {
    const root = container(`
      <div>
        <button role="tab">Tab</button>
        <button role="radio">Radio</button>
        <input role="switch" type="checkbox" />
      </div>
    `);
    expect(auditKeyboardEquivalents(root)).toEqual([]);
  });

  it("flags custom controls without a tabindex", () => {
    const root = container(`
      <div>
        <div role="button" aria-label="Focus Cassandra">Cassandra</div>
        <span role="radio">Miss</span>
      </div>
    `);
    const issues = auditKeyboardEquivalents(root);
    expect(issues).toHaveLength(2);
    expect(issues[0].selector).toContain('role="button"');
    expect(issues[0].description).toContain("no tabindex");
    expect(issues[1].selector).toContain('role="radio"');
  });

  it("flags explicitly negative tabindex as unreachable", () => {
    const root = container('<div role="button" tabindex="-1">Nope</div>');
    expect(auditKeyboardEquivalents(root)).toHaveLength(1);
  });

  it("accepts custom controls with tabindex=0, including SVG groups", () => {
    const root = container(`
      <div>
        <div role="button" tabindex="0">Yes</div>
        <svg><g role="button" tabindex="0" aria-label="Server A"></g></svg>
        <div role="checkbox" tabindex="0">Check</div>
      </div>
    `);
    expect(auditKeyboardEquivalents(root)).toEqual([]);
  });

  it("ignores elements that merely carry tabindex without a control role", () => {
    const root = container(
      '<div tabindex="0" class="scroll-panel">Scroll</div>'
    );
    expect(auditKeyboardEquivalents(root)).toEqual([]);
  });

  it("returns plain serialisable issue objects", () => {
    const root = container('<div role="button">Bad</div>');
    const issues: KeyboardIssue[] = auditKeyboardEquivalents(root);
    expect(JSON.parse(JSON.stringify(issues))).toEqual(issues);
  });
});
