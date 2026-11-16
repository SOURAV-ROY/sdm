import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import PageCompletion from "../../.vitepress/theme/components/PageCompletion.vue";
import * as confettiModule from "../../.vitepress/theme/composables/useConfetti";

describe("<PageCompletion /> Component (Tasks 3.1.1 & 3.1.2)", () => {
  const testPath = "01-foundations/clustering-fundamentals";

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("does not render on homepage ('/' or 'index')", () => {
    const wrapper = mount(PageCompletion, {
      props: { path: "/" },
    });
    expect(wrapper.find(".sdm-page-completion").exists()).toBe(false);

    const wrapperIndex = mount(PageCompletion, {
      props: { path: "index" },
    });
    expect(wrapperIndex.find(".sdm-page-completion").exists()).toBe(false);
  });

  it("renders on documentation pages in uncompleted state by default", () => {
    const wrapper = mount(PageCompletion, {
      props: { path: testPath },
    });

    expect(wrapper.find(".sdm-page-completion").exists()).toBe(true);
    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("false");
    expect(wrapper.find(".sdm-completion-title").text()).toBe(
      "Mark as complete"
    );
    expect(wrapper.find(".sdm-completion-badge").exists()).toBe(false);
  });

  it("hydrates pre-existing completed state from localStorage", () => {
    localStorage.setItem(
      `sdm:completed:${testPath}`,
      JSON.stringify({ completed: true, completedAt: 1700000000000 })
    );

    const wrapper = mount(PageCompletion, {
      props: { path: testPath },
    });

    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("true");
    expect(wrapper.find(".sdm-completion-title").text()).toBe(
      "Page Completed!"
    );
    expect(wrapper.find(".sdm-completion-badge").text()).toContain("✓ Done");
    expect(wrapper.find(".sdm-completion-checkbox").classes()).toContain(
      "is-checked"
    );
  });

  it("toggles complete state on click, writes to localStorage, and fires confetti", async () => {
    const confettiSpy = vi
      .spyOn(confettiModule, "fireCelebrationConfetti")
      .mockResolvedValue(undefined);

    const wrapper = mount(PageCompletion, {
      props: { path: testPath },
    });

    // 1. Click to mark complete
    const card = wrapper.find(".sdm-completion-card");
    await card.trigger("click");

    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("true");
    expect(wrapper.find(".sdm-completion-title").text()).toBe(
      "Page Completed!"
    );
    expect(wrapper.find(".sdm-completion-badge").exists()).toBe(true);
    expect(confettiSpy).toHaveBeenCalledTimes(1);

    // Verify localStorage key
    const raw = localStorage.getItem(`sdm:completed:${testPath}`);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!).completed).toBe(true);

    // 2. Click again to mark incomplete
    await card.trigger("click");

    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("false");
    expect(wrapper.find(".sdm-completion-title").text()).toBe(
      "Mark as complete"
    );
    expect(wrapper.find(".sdm-completion-badge").exists()).toBe(false);

    // Verify item was removed from localStorage and confetti was not called again
    expect(localStorage.getItem(`sdm:completed:${testPath}`)).toBeNull();
    expect(confettiSpy).toHaveBeenCalledTimes(1);
  });

  it("supports keyboard toggling via Enter and Space keys", async () => {
    const wrapper = mount(PageCompletion, {
      props: { path: testPath, showConfetti: false },
    });

    const card = wrapper.find(".sdm-completion-card");

    // Press Enter to complete
    await card.trigger("keydown", { key: "Enter" });
    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("true");

    // Press Space to uncomplete
    await card.trigger("keydown", { key: " " });
    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("false");
  });

  it("respects showConfetti: false prop", async () => {
    const confettiSpy = vi
      .spyOn(confettiModule, "fireCelebrationConfetti")
      .mockResolvedValue(undefined);

    const wrapper = mount(PageCompletion, {
      props: { path: testPath, showConfetti: false },
    });

    await wrapper.find(".sdm-completion-card").trigger("click");

    expect(
      wrapper.find(".sdm-completion-card").attributes("aria-checked")
    ).toBe("true");
    expect(confettiSpy).not.toHaveBeenCalled();
  });

  describe("Auto-Generated Quiz Integration (Task 3.1.2)", () => {
    it("renders the auto-generated 5-question quiz for mapped major pages", () => {
      const wrapper = mount(PageCompletion, {
        props: { path: "01-foundations/clustering-fundamentals" },
      });

      expect(wrapper.find(".sdm-auto-quiz-container").exists()).toBe(true);
      expect(wrapper.find(".sdm-auto-quiz-badge").text()).toContain(
        "Knowledge Check"
      );
      expect(wrapper.find(".sdm-auto-quiz-count").text()).toBe("5 Questions");
      expect(wrapper.find(".sdm-auto-quiz").exists()).toBe(true);
    });

    it("respects showAutoQuiz: false prop to opt out of auto-quiz", () => {
      const wrapper = mount(PageCompletion, {
        props: {
          path: "01-foundations/clustering-fundamentals",
          showAutoQuiz: false,
        },
      });

      expect(wrapper.find(".sdm-auto-quiz-container").exists()).toBe(false);
      expect(wrapper.find(".sdm-completion-card").exists()).toBe(true);
    });
  });
});
