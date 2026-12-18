import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import ShortcutsHelp from "../../.vitepress/theme/components/ShortcutsHelp.vue";
import { KEYBOARD_SHORTCUTS } from "../../.vitepress/theme/composables/useKeyboardShortcuts";

function key(k: string, opts: KeyboardEventInit = {}) {
  return new KeyboardEvent("keydown", {
    key: k,
    bubbles: true,
    cancelable: true,
    ...opts,
  });
}

let wrapper: VueWrapper | undefined;

function mountHelp() {
  wrapper = mount(ShortcutsHelp);
  return wrapper;
}

describe("<ShortcutsHelp /> Component (Task 3.1.10)", () => {
  beforeEach(() => {
    document.body.style.overflow = "";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it("renders a hidden root with no dialog initially", () => {
    const w = mountHelp();
    expect(w.find(".sdm-shortcuts-help__backdrop").exists()).toBe(false);
    expect(w.attributes("aria-hidden")).toBe("true");
  });

  it("lists every registered shortcut in the help dialog", async () => {
    const w = mountHelp();
    (w.vm as any).openHelp();
    await (w.vm as any).$nextTick();
    await (w.vm as any).$nextTick();

    const rows = document.querySelectorAll(".sdm-shortcuts-help__row");
    expect(rows.length).toBe(KEYBOARD_SHORTCUTS.length);
    expect(document.body.textContent).toContain("Keyboard shortcuts");
    expect(document.body.textContent).toContain("Go to home page");
    expect(document.body.textContent).toContain("Open search");
  });

  it("opens the dialog on ? and closes on Escape", async () => {
    const w = mountHelp();

    window.dispatchEvent(key("?"));
    await (w.vm as any).$nextTick();
    expect((w.vm as any).open).toBe(true);

    window.dispatchEvent(key("Escape"));
    await (w.vm as any).$nextTick();
    expect((w.vm as any).open).toBe(false);
  });

  it("exposes an accessible dialog with a labelled title and close button", async () => {
    const w = mountHelp();
    (w.vm as any).openHelp();
    await (w.vm as any).$nextTick();
    await (w.vm as any).$nextTick();

    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(dialog?.getAttribute("aria-labelledby")).toBe(
      "sdm-shortcuts-help-title"
    );
    expect(
      document.querySelector("#sdm-shortcuts-help-title")?.textContent
    ).toContain("Keyboard shortcuts");
    expect(
      document.querySelector('[aria-label="Close keyboard shortcuts"]')
    ).not.toBeNull();
  });

  it("closes when the backdrop is clicked", async () => {
    const w = mountHelp();
    (w.vm as any).openHelp();
    await (w.vm as any).$nextTick();
    await (w.vm as any).$nextTick();

    const backdrop = document.querySelector(
      ".sdm-shortcuts-help__backdrop"
    ) as HTMLElement;
    backdrop.click();
    await (w.vm as any).$nextTick();
    expect((w.vm as any).open).toBe(false);
  });

  it("locks body scroll while open and restores it on close", async () => {
    const w = mountHelp();
    (w.vm as any).openHelp();
    await (w.vm as any).$nextTick();
    expect(document.body.style.overflow).toBe("hidden");

    (w.vm as any).closeHelp();
    await (w.vm as any).$nextTick();
    expect(document.body.style.overflow).toBe("");
  });

  it("shows the g-chord hint and clears it after a shortcut", async () => {
    const w = mountHelp();

    window.dispatchEvent(key("g"));
    await (w.vm as any).$nextTick();
    expect((w.vm as any).chordArmed).toBe(true);
    expect(w.text()).toContain("home");

    window.dispatchEvent(key("h"));
    await (w.vm as any).$nextTick();
    expect((w.vm as any).chordArmed).toBe(false);
  });

  it("removes its listeners and restores scroll on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    mountHelp();
    wrapper!.unmount();
    expect(remove).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(document.body.style.overflow).toBe("");
    wrapper = undefined;
  });

  it("mounts safely without a VitePress router context (SSR-safe)", () => {
    expect(() => mount(ShortcutsHelp)).not.toThrow();
  });
});
