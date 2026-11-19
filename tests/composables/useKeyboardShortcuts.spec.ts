/**
 * Unit tests for useKeyboardShortcuts composable — Task 3.1.10.
 *
 * Run with:  npx vitest run tests/composables/useKeyboardShortcuts.spec.ts
 *
 * Covers:
 *   • KEYBOARD_SHORTCUTS / CHORD_PREFIX / CHORD_TIMEOUT_MS constants
 *   • isEditingContent — inputs, textarea, contentEditable, nested targets
 *   • normalizeKey / matchShortcut — all three shortcuts, invalid sequences
 *   • KeyChordTracker — prefix arming, completion, cancel, reset
 *   • dispatchSearchHotkey — synthesizes Cmd/Ctrl+K
 *   • useKeyboardShortcuts — mounted listener, chord flow, typing guard, cleanup
 */

import { describe, expect, it, vi, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick } from "vue";
import {
  CHORD_PREFIX,
  CHORD_TIMEOUT_MS,
  KEYBOARD_SHORTCUTS,
  KeyChordTracker,
  dispatchSearchHotkey,
  isEditingContent,
  matchShortcut,
  normalizeKey,
  useKeyboardShortcuts,
} from "../../.vitepress/theme/composables/useKeyboardShortcuts";

const mounted: Array<{ unmount: () => void }> = [];

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

function key(k: string, opts: KeyboardEventInit = {}) {
  return new KeyboardEvent("keydown", {
    key: k,
    bubbles: true,
    cancelable: true,
    ...opts,
  });
}

describe("constants", () => {
  it("exposes the three required shortcuts", () => {
    expect(KEYBOARD_SHORTCUTS.length).toBe(3);
    expect(KEYBOARD_SHORTCUTS.map((s) => [...s.keys])).toEqual([
      ["g", "h"],
      ["g", "s"],
      ["?"],
    ]);
  });

  it("has a frozen manifest with descriptions", () => {
    expect(Object.isFrozen(KEYBOARD_SHORTCUTS)).toBe(true);
    for (const s of KEYBOARD_SHORTCUTS) {
      expect(s.description.length).toBeGreaterThan(0);
    }
  });

  it("uses 'g' as the chord prefix with a 1.5s timeout", () => {
    expect(CHORD_PREFIX).toBe("g");
    expect(CHORD_TIMEOUT_MS).toBe(1500);
  });
});

describe("isEditingContent", () => {
  it("detects input, select and textarea targets", () => {
    for (const tag of ["INPUT", "SELECT", "TEXTAREA"]) {
      expect(isEditingContent({ tagName: tag })).toBe(true);
      expect(isEditingContent({ tagName: tag.toLowerCase() })).toBe(true);
    }
  });

  it("detects contentEditable elements", () => {
    expect(isEditingContent({ tagName: "DIV", isContentEditable: true })).toBe(
      true
    );
  });

  it("uses closest() for nested targets", () => {
    const closest = vi.fn((sel: string) => (sel.includes("input") ? {} : null));
    expect(isEditingContent({ tagName: "SPAN", closest })).toBe(true);
    expect(closest).toHaveBeenCalledWith(
      'input, select, textarea, [contenteditable="true"]'
    );
  });

  it("rejects regular elements and nullish targets", () => {
    expect(isEditingContent({ tagName: "DIV" })).toBe(false);
    expect(isEditingContent({ tagName: "A" })).toBe(false);
    expect(isEditingContent(null)).toBe(false);
    expect(isEditingContent(undefined)).toBe(false);
    expect(isEditingContent({})).toBe(false);
  });
});

describe("normalizeKey", () => {
  it("lowercases keys and handles nullish input", () => {
    expect(normalizeKey("G")).toBe("g");
    expect(normalizeKey("?")).toBe("?");
    expect(normalizeKey(undefined as unknown as string)).toBe("");
  });
});

describe("matchShortcut", () => {
  it("matches g h → home and g s → search", () => {
    expect(matchShortcut(["g", "h"])).toBe("home");
    expect(matchShortcut(["g", "s"])).toBe("search");
  });

  it("matches ? → help and is case-insensitive", () => {
    expect(matchShortcut(["?"])).toBe("help");
    expect(matchShortcut(["G", "H"])).toBe("home");
  });

  it("rejects unknown or malformed sequences", () => {
    expect(matchShortcut(["g", "x"])).toBeNull();
    expect(matchShortcut(["h", "g"])).toBeNull();
    expect(matchShortcut(["g"])).toBeNull();
    expect(matchShortcut([])).toBeNull();
    expect(matchShortcut(["g", "h", "s"])).toBeNull();
  });
});

describe("KeyChordTracker", () => {
  it("arms on the prefix and completes g h", () => {
    const t = new KeyChordTracker();
    expect(t.push("g")).toBeNull();
    expect(t.isArmed).toBe(true);
    expect(t.push("h")).toBe("home");
    expect(t.isArmed).toBe(false);
  });

  it("completes g s", () => {
    const t = new KeyChordTracker();
    t.push("g");
    expect(t.push("s")).toBe("search");
  });

  it("handles ? directly without arming", () => {
    const t = new KeyChordTracker();
    expect(t.push("?")).toBe("help");
    expect(t.isArmed).toBe(false);
  });

  it("cancels the chord when an unrelated key follows the prefix", () => {
    const t = new KeyChordTracker();
    t.push("g");
    expect(t.push("x")).toBeNull();
    expect(t.isArmed).toBe(false);
  });

  it("is case-insensitive", () => {
    const t = new KeyChordTracker();
    t.push("G");
    expect(t.push("H")).toBe("home");
  });

  it("reset() disarms the prefix", () => {
    const t = new KeyChordTracker();
    t.push("g");
    t.reset();
    expect(t.isArmed).toBe(false);
    expect(t.push("h")).toBeNull();
  });
});

describe("dispatchSearchHotkey", () => {
  it("dispatches a keydown with the search modifier set", () => {
    const spy = vi.spyOn(window, "dispatchEvent");
    expect(dispatchSearchHotkey()).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    const event = spy.mock.calls[0][0] as KeyboardEvent;
    expect(event.type).toBe("keydown");
    expect(event.key).toBe("k");
    expect(event.metaKey || event.ctrlKey).toBe(true);
  });
});

describe("useKeyboardShortcuts", () => {
  function Harness(props: {
    onHome: () => void;
    onSearch: () => void;
    onHelp: () => void;
    onChordStart?: () => void;
  }) {
    const Component = defineComponent({
      setup() {
        const { chordArmed, displayShortcuts } = useKeyboardShortcuts(props);
        return () =>
          h("div", {
            "data-armed": chordArmed.value ? "true" : "false",
            "data-count": displayShortcuts.value.length,
          });
      },
    });
    const wrapper = mount(Component);
    mounted.push(wrapper);
    return wrapper;
  }

  it("installs a window keydown listener on mount and removes it on unmount", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const wrapper = Harness({
      onHome: vi.fn(),
      onSearch: vi.fn(),
      onHelp: vi.fn(),
    });

    expect(add).toHaveBeenCalledWith("keydown", expect.any(Function));
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith("keydown", expect.any(Function));
  });

  it("fires the home action on g h", () => {
    const onHome = vi.fn();
    Harness({ onHome, onSearch: vi.fn(), onHelp: vi.fn() });

    window.dispatchEvent(key("g"));
    window.dispatchEvent(key("h"));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("fires the search action on g s and calls preventDefault", () => {
    const onSearch = vi.fn();
    Harness({ onHome: vi.fn(), onSearch, onHelp: vi.fn() });

    window.dispatchEvent(key("g"));
    const s = key("s");
    const prevent = vi.spyOn(s, "preventDefault");
    window.dispatchEvent(s);
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(prevent).toHaveBeenCalled();
  });

  it("fires the help action on ?", () => {
    const onHelp = vi.fn();
    Harness({ onHome: vi.fn(), onSearch: vi.fn(), onHelp });
    window.dispatchEvent(key("?"));
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it("exposes an armed chord state and notifies onChordStart", async () => {
    const onChordStart = vi.fn();
    const wrapper = Harness({
      onHome: vi.fn(),
      onSearch: vi.fn(),
      onHelp: vi.fn(),
      onChordStart,
    });

    window.dispatchEvent(key("g"));
    await nextTick();
    await nextTick();
    expect(wrapper.find("div").attributes("data-armed")).toBe("true");
    expect(onChordStart).toHaveBeenCalledTimes(1);

    window.dispatchEvent(key("h"));
    await nextTick();
    await nextTick();
    expect(wrapper.find("div").attributes("data-armed")).toBe("false");
  });

  it("ignores keys typed into inputs", () => {
    const onHelp = vi.fn();
    Harness({ onHome: vi.fn(), onSearch: vi.fn(), onHelp });

    const input = document.createElement("input");
    document.body.appendChild(input);
    input.dispatchEvent(key("?"));
    expect(onHelp).not.toHaveBeenCalled();
  });

  it("ignores already-prevented and Alt-modified events", () => {
    const onHelp = vi.fn();
    Harness({ onHome: vi.fn(), onSearch: vi.fn(), onHelp });

    const prevented = key("?");
    prevented.preventDefault();
    window.dispatchEvent(prevented);
    window.dispatchEvent(key("?", { altKey: true }));
    expect(onHelp).not.toHaveBeenCalled();
  });

  it("exposes displayShortcuts derived from the manifest", () => {
    const wrapper = Harness({
      onHome: vi.fn(),
      onSearch: vi.fn(),
      onHelp: vi.fn(),
    });
    expect(wrapper.find("div").attributes("data-count")).toBe(
      String(KEYBOARD_SHORTCUTS.length)
    );
  });
});
