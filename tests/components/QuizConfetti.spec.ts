import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import Quiz from "../../.vitepress/theme/components/Quiz.vue";
import * as confettiModule from "../../.vitepress/theme/composables/useConfetti";

describe("<Quiz /> Confetti Integration (Task 2.3.2)", () => {
  const sampleQuestions = [
    {
      id: "q1",
      question: "Which algorithm ensures optimal cache eviction in LRU?",
      type: "single" as const,
      options: ["Least Recently Used", "First In First Out"],
      answer: 0,
      explanation:
        "LRU evicts the item that has not been accessed the longest.",
    },
  ];

  beforeEach(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("triggers celebration confetti when quiz is submitted with passing score", async () => {
    const celebrationSpy = vi
      .spyOn(confettiModule, "fireCelebrationConfetti")
      .mockResolvedValue(undefined);

    const wrapper = mount(Quiz, {
      props: {
        quizId: "confetti-test-pass",
        questions: sampleQuestions,
        shuffle: false,
        passingScore: 70,
      },
    });

    // Select the correct option (index 0: "Least Recently Used")
    const optionBtn = wrapper.find(".sdm-quiz__option");
    await optionBtn.trigger("click");

    // Click Submit
    const submitBtn = wrapper.find(".sdm-quiz__submit-btn");
    await submitBtn.trigger("click");

    expect((wrapper.vm as any).score.passed).toBe(true);
    expect(celebrationSpy).toHaveBeenCalledTimes(1);
  });

  it("does not trigger celebration confetti when quiz score is failing", async () => {
    const celebrationSpy = vi
      .spyOn(confettiModule, "fireCelebrationConfetti")
      .mockResolvedValue(undefined);

    const wrapper = mount(Quiz, {
      props: {
        quizId: "confetti-test-fail",
        questions: sampleQuestions,
        shuffle: false,
        passingScore: 100,
      },
    });

    // Select incorrect option (index 1: "First In First Out")
    const options = wrapper.findAll(".sdm-quiz__option");
    await options[1].trigger("click");

    // Click Submit
    const submitBtn = wrapper.find(".sdm-quiz__submit-btn");
    await submitBtn.trigger("click");

    expect((wrapper.vm as any).score.passed).toBe(false);
    expect(celebrationSpy).not.toHaveBeenCalled();
  });
});
