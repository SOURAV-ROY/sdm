import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import CodeCopyButton from "../../.vitepress/theme/components/CodeCopyButton.vue";
import { COPY_STATE_COOLDOWN_MS } from "../../.vitepress/theme/composables/useCodeCopy";

function mockClipboard(impl: (text: string) => Promise<void> | void) {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn((text: string) => Promise.resolve(impl(text))) },
  });
}

describe("<CodeCopyButton /> Component (Task 3.1.7)", () => {
  beforeEach(() => {
    mockClipboard(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders an accessible button with a live status region", () => {
    const wrapper = mount(CodeCopyButton, {
      props: { code: "const a = 1;", lang: "js" },
    });

    const button = wrapper.find("button.sdm-code-copy__button");
    expect(button.exists()).toBe(true);
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-label")).toBe("Copy js code to clipboard");
    expect(button.attributes("title")).toBe("Copy js code to clipboard");
    expect(wrapper.find('[role="status"]').attributes("aria-live")).toBe(
      "polite"
    );
    expect(button.attributes("aria-describedby")).toBe(
      wrapper.find('[role="status"]').attributes("id")
    );
  });

  it("copies the exact code on click", async () => {
    const wrapper = mount(CodeCopyButton, {
      props: { code: "const a = 1;\nconsole.log(a);", lang: "js" },
    });

    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "const a = 1;\nconsole.log(a);"
    );
  });

  it("renders icon-only by default (no visible label) and announces success", async () => {
    const wrapper = mount(CodeCopyButton, {
      props: { code: "go()", lang: "go" },
    });

    expect(wrapper.find(".sdm-code-copy__label").exists()).toBe(false);
    expect(wrapper.find("button").text().trim()).toBe("");
    expect(wrapper.find("svg.sdm-code-copy__icon").exists()).toBe(true);

    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(wrapper.find(".sdm-code-copy__label").exists()).toBe(false);
    expect(wrapper.find("button").text().trim()).toBe("");
    expect(wrapper.find("button").classes()).toContain(
      "sdm-code-copy__button--copied"
    );
    expect(wrapper.find('[role="status"]').text()).toContain(
      "Code copied to clipboard"
    );
  });

  it("shows an icon-only failure state when the clipboard write rejects", async () => {
    mockClipboard(() => Promise.reject(new Error("denied")));
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: () => false,
    });
    const wrapper = mount(CodeCopyButton, { props: { code: "x", lang: "ts" } });

    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(wrapper.find(".sdm-code-copy__label").exists()).toBe(false);
    expect(wrapper.find("button").text().trim()).toBe("");
    expect(wrapper.find("button").classes()).toContain(
      "sdm-code-copy__button--error"
    );
    expect(wrapper.find('[role="status"]').text()).toContain(
      "Could not copy code"
    );
  });

  it("returns to idle after the cooldown", async () => {
    vi.useFakeTimers();
    const wrapper = mount(CodeCopyButton, { props: { code: "x" } });

    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(wrapper.find("button").classes()).toContain(
      "sdm-code-copy__button--copied"
    );

    vi.advanceTimersByTime(COPY_STATE_COOLDOWN_MS);
    await flushPromises();
    expect(wrapper.find("button").classes()).toContain(
      "sdm-code-copy__button--idle"
    );
    expect(wrapper.find('[role="status"]').text()).toBe("");
  });

  it("renders a text label only when showLabel is explicitly true", () => {
    const iconOnly = mount(CodeCopyButton, {
      props: { code: "x" },
    });
    expect(iconOnly.find(".sdm-code-copy__label").exists()).toBe(false);

    const labeled = mount(CodeCopyButton, {
      props: { code: "x", showLabel: true },
    });
    expect(labeled.find(".sdm-code-copy__label").text()).toBe("Copy code");
  });

  it("uses a language-neutral label when no lang prop is given", () => {
    const wrapper = mount(CodeCopyButton, { props: { code: "x" } });
    expect(wrapper.find("button").attributes("aria-label")).toBe(
      "Copy code to clipboard"
    );
  });

  it("mounts without browser-only side effects (SSR-safe)", () => {
    expect(() => mount(CodeCopyButton, { props: { code: "x" } })).not.toThrow();
  });
});
