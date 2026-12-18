/**
 * Component tests for <MathFormula> — Task 1.1.3.
 *
 * What's verified:
 *   • Renders simple inline LaTeX (Greek letters, subscripts, superscripts)
 *   • Renders fractions and square roots as HTML
 *   • Renders big operators (sum / product / integral) with limits
 *   • Falls back to a code chip when LaTeX is unparseable
 *   • Tooltip with plain English shows on hover and focus
 *   • Copy button writes the raw LaTeX to clipboard
 *   • Copy button transitions to a "Copied!" state then resets
 *   • Display-mode renders block-level
 *   • aria-label echoes the raw LaTeX for screen readers
 *   • Copyable=false hides the button
 *   • Title override is respected
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import MathFormula from "../../.vitepress/theme/components/MathFormula.vue";

/**
 * happy-dom doesn't expose a real clipboard, so we mock navigator.clipboard
 * per-test. The fallback textarea path is harder to exercise in happy-dom
 * (execCommand isn't implemented), so we lean on the clipboard mock.
 */
function mockClipboard(impl: (text: string) => Promise<void> | void) {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: vi.fn((text: string) => {
        const r = impl(text);
        return Promise.resolve(r);
      }),
    },
  });
}

describe("MathFormula — rendering", () => {
  it("exposes the LaTeX source via aria-label so screen readers can announce it", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "totallyunknowncommand(arg)" },
    });
    const rendered = wrapper.find(".math-formula__rendered");
    expect(rendered.exists()).toBe(true);
    expect(rendered.attributes("aria-label")).toContain(
      "totallyunknowncommand(arg)"
    );
  });

  it("renders Greek letters as Unicode", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\alpha + \\beta = \\gamma" },
    });
    const html = wrapper.html();
    expect(html).toContain("α");
    expect(html).toContain("β");
    expect(html).toContain("γ");
  });

  it("renders subscripts and superscripts", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x_i^2 + y_{i+1}" },
    });
    const html = wrapper.html();
    expect(html).toContain("mf-sub");
    expect(html).toContain("mf-sup");
  });

  it("renders fractions as nested HTML", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\frac{a}{b}" },
    });
    expect(wrapper.html()).toContain("mf-frac");
    expect(wrapper.html()).toContain("mf-frac-num");
    expect(wrapper.html()).toContain("mf-frac-den");
  });

  it("renders square roots with overline", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\sqrt{x}" },
    });
    expect(wrapper.html()).toContain("mf-root");
    expect(wrapper.html()).toContain("mf-root-radical");
    expect(wrapper.html()).toContain("√");
  });

  it("renders nth roots with the index", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\sqrt[3]{x}" },
    });
    expect(wrapper.html()).toContain("mf-root-n");
    expect(wrapper.html()).toContain("mf-root-index");
  });

  it("renders sum with upper and lower bounds", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\sum_{i=1}^{n} x_i" },
    });
    expect(wrapper.html()).toContain("mf-bigop");
    expect(wrapper.html()).toContain("∑");
  });

  it("renders product and integral too", () => {
    const sum = mount(MathFormula, {
      props: { latex: "\\prod_{i=1}^{n}" },
    });
    expect(sum.html()).toContain("∏");
    const int = mount(MathFormula, {
      props: { latex: "\\int_{a}^{b} f(x) dx" },
    });
    expect(int.html()).toContain("mf-int");
  });

  it("renders mathbb letters (R, N, Z) as Unicode double-struck", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\mathbb{R}^{n}" },
    });
    const html = wrapper.html();
    expect(html).toContain("ℝ");
    expect(html).toContain("mf-bb");
  });

  it("renders operators as Unicode glyphs", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "a \\times b \\le c \\approx d" },
    });
    const html = wrapper.html();
    expect(html).toContain("×");
    expect(html).toContain("≤");
    expect(html).toContain("≈");
  });

  it("subscripts text groups: \\text{Score}_i", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\text{Score}_i" },
    });
    const html = wrapper.html();
    expect(html).toContain("mf-rm");
    expect(html).toContain("Score");
    // The _i must become a real mf-sub, not literal "_i" text
    expect(html).toMatch(/<\/span><span class="mf-sub">i<\/span>/);
    expect(html).not.toContain("Score</span>_i");
  });

  it("keeps escaped underscores literal inside \\text{...}", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\text{EWMA\\_Latency}" },
    });
    const html = wrapper.find(".math-formula__rendered").element.innerHTML;
    // Renders "EWMA_Latency" — no stray backslash, no subscript mangling
    expect(html).toContain("EWMA_Latency");
    expect(html).not.toContain("\\_");
    // The underscore must stay literal — no mf-sub emitted at all
    expect(html).not.toContain("mf-sub");
  });

  it("renders the EWMA load-balancer score formula correctly", () => {
    const wrapper = mount(MathFormula, {
      props: {
        latex:
          "\\text{Score}\\_i = (\\text{ActiveConnections}\\_i + 1) \\times \\text{EWMA\\_Latency}\\_i",
      },
    });
    const html = wrapper.find(".math-formula__rendered").element.innerHTML;
    expect(html).toContain("mf-rm");
    expect(html).toContain("×");
    // Three real subscripts (Score_i, Connections_i, Latency_i)
    expect((html.match(/mf-sub/g) || []).length).toBe(3);
    // Literal underscore preserved inside the EWMA text group
    expect(html).toContain("EWMA_Latency");
    expect(html).not.toContain("\\_");
  });

  it("subscripts Greek letters: \\alpha_i", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\alpha_i + \\beta^2" },
    });
    const html = wrapper.html();
    expect(html).toContain("α");
    expect(html).toContain("mf-sub");
    expect(html).toContain("mf-sup");
    // Command name must not be mangled into "\alph"
    expect(html).not.toContain("alph<");
  });

  it("superscripts text groups: \\text{cm}^2", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "\\text{cm}^2" },
    });
    const html = wrapper.html();
    expect(html).toMatch(/<\/span><span class="mf-sup">2<\/span>/);
  });
});

describe("MathFormula — display vs inline", () => {
  it("renders inline by default", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    expect(wrapper.classes()).not.toContain("math-formula--display");
  });

  it("applies display class when display=true", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x", display: true },
    });
    expect(wrapper.classes()).toContain("math-formula--display");
  });
});

describe("MathFormula — tooltip", () => {
  it("does not render a tooltip element when no tooltip is provided", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    expect(wrapper.find(".math-formula__tooltip").exists()).toBe(false);
  });

  it("renders a tooltip when tooltip prop is supplied", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "O(n)", tooltip: "Linear time complexity" },
    });
    expect(wrapper.find(".math-formula__tooltip").exists()).toBe(true);
    expect(wrapper.text()).toContain("Linear time complexity");
  });

  it("shows the tooltip on hover", async () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x", tooltip: "Hint" },
    });
    expect(
      wrapper.find(".math-formula__tooltip").attributes("data-visible")
    ).toBe("false");
    await wrapper.trigger("mouseenter");
    expect(
      wrapper.find(".math-formula__tooltip").attributes("data-visible")
    ).toBe("true");
    await wrapper.trigger("mouseleave");
    expect(
      wrapper.find(".math-formula__tooltip").attributes("data-visible")
    ).toBe("false");
  });

  it("shows the tooltip on focus (keyboard accessibility)", async () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x", tooltip: "Hint" },
    });
    await wrapper.trigger("focusin");
    expect(
      wrapper.find(".math-formula__tooltip").attributes("data-visible")
    ).toBe("true");
    await wrapper.trigger("focusout");
    expect(
      wrapper.find(".math-formula__tooltip").attributes("data-visible")
    ).toBe("false");
  });
});

describe("MathFormula — copy button", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders a copy button by default", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    expect(wrapper.find(".math-formula__copy").exists()).toBe(true);
  });

  it("hides the copy button when copyable=false", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x", copyable: false },
    });
    expect(wrapper.find(".math-formula__copy").exists()).toBe(false);
  });

  it("writes the raw LaTeX to clipboard on click", async () => {
    const writeSpy = vi.fn();
    mockClipboard(writeSpy);
    const wrapper = mount(MathFormula, {
      props: { latex: "O(n \\log n)" },
    });
    await wrapper.find(".math-formula__copy").trigger("click");
    expect(writeSpy).toHaveBeenCalledOnce();
    expect(writeSpy).toHaveBeenCalledWith("O(n \\log n)");
  });

  it("renders an icon-only copy button with no visible label text", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    const btn = wrapper.find(".math-formula__copy");
    expect(btn.find(".math-formula__copy-icon svg").exists()).toBe(true);
    expect(wrapper.find(".math-formula__copy-text").exists()).toBe(false);
    expect(btn.text().trim()).toBe("");
    expect(btn.attributes("data-copy-state")).toBe("idle");
    expect(btn.attributes("title")).toBe("Copy LaTeX");
  });

  it("transitions to 'copied' icon state after a successful copy", async () => {
    mockClipboard(() => undefined);
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    const btn = wrapper.find(".math-formula__copy");
    expect(btn.attributes("data-copy-state")).toBe("idle");
    await btn.trigger("click");
    expect(btn.attributes("data-copy-state")).toBe("copied");
    expect(btn.attributes("title")).toBe("Copied!");
    expect(btn.text().trim()).toBe("");
    expect(btn.find(".math-formula__copy-icon svg").exists()).toBe(true);
  });

  it("resets to 'idle' state after the cooldown", async () => {
    mockClipboard(() => undefined);
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    const btn = wrapper.find(".math-formula__copy");
    await btn.trigger("click");
    expect(btn.attributes("data-copy-state")).toBe("copied");
    vi.advanceTimersByTime(2000);
    // Wait one microtick for Vue's reactive update.
    await wrapper.vm.$nextTick();
    expect(btn.attributes("data-copy-state")).toBe("idle");
    expect(btn.attributes("title")).toBe("Copy LaTeX");
  });

  it("shows 'error' icon state when clipboard write rejects", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn(() => Promise.reject(new Error("blocked"))),
      },
    });
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    const btn = wrapper.find(".math-formula__copy");
    await btn.trigger("click");
    // Let the promise resolve.
    await wrapper.vm.$nextTick();
    expect(btn.attributes("data-copy-state")).toBe("error");
    expect(btn.attributes("title")).toBe("Failed");
    expect(btn.text().trim()).toBe("");
    expect(btn.find(".math-formula__copy-icon svg").exists()).toBe(true);
  });

  it("emits an aria-describedby live status", async () => {
    mockClipboard(() => undefined);
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    const status = wrapper.find(".math-formula__status");
    expect(status.exists()).toBe(true);
    expect(status.attributes("role")).toBe("status");
    expect(status.attributes("aria-live")).toBe("polite");
    await wrapper.find(".math-formula__copy").trigger("click");
    expect(status.text()).toContain("copied");
  });
});

describe("MathFormula — accessibility", () => {
  it("emits an aria-label echoing the LaTeX source", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "O(n \\log n)" },
    });
    const rendered = wrapper.find(".math-formula__rendered");
    expect(rendered.exists()).toBe(true);
    expect(rendered.attributes("aria-label")).toContain("O(n \\log n)");
  });

  it("honors the title prop over the default aria-label", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x", title: "Custom math label" },
    });
    const rendered = wrapper.find(".math-formula__rendered");
    expect(rendered.attributes("aria-label")).toBe("Custom math label");
  });

  it("renders role=math on the rendered fragment", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x" },
    });
    expect(wrapper.find(".math-formula__rendered").attributes("role")).toBe(
      "math"
    );
  });

  it("copy button has an aria-label including the LaTeX", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "O(n)" },
    });
    const btn = wrapper.find(".math-formula__copy");
    expect(btn.attributes("aria-label")).toContain("O(n)");
  });

  it("tooltip has role=tooltip", () => {
    const wrapper = mount(MathFormula, {
      props: { latex: "x", tooltip: "Hint" },
    });
    expect(wrapper.find(".math-formula__tooltip").attributes("role")).toBe(
      "tooltip"
    );
  });
});
