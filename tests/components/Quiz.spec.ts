import { beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import Quiz from "../../.vitepress/theme/components/Quiz.vue";
import type { QuizQuestion } from "../../.vitepress/theme/composables/useQuiz";
import { QUIZ_PASSED_EVENT } from "../../.vitepress/theme/composables/useXp";

describe("<Quiz /> Component", () => {
  const sampleQuestions: QuizQuestion[] = [
    {
      id: "q1",
      question: "Which DNS record maps to IPv4?",
      type: "single",
      options: ["CNAME", "A", "AAAA"],
      answer: 1, // "A"
      explanation: "A records map hostnames to IPv4 addresses.",
      hint: "Single letter for IPv4",
    },
    {
      id: "q2",
      question: "HTTP/3 uses UDP via QUIC.",
      type: "boolean",
      answer: true,
      explanation: "HTTP/3 replaces TCP with QUIC over UDP.",
    },
    {
      id: "q3",
      question: "Select microservices patterns:",
      type: "multiple",
      options: ["Circuit Breaker", "Monolithic Binary", "Saga Pattern"],
      answer: [0, 2],
      explanation: "Circuit Breaker and Saga are microservice patterns.",
    },
  ];

  beforeEach(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it("renders with custom questions and displays title", () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "test-quiz-1",
        title: "Networking 101",
        description: "Test your networking knowledge",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    expect(wrapper.find(".sdm-quiz__title").text()).toBe("Networking 101");
    expect(wrapper.find(".sdm-quiz__desc").text()).toBe(
      "Test your networking knowledge"
    );
    expect(wrapper.findAll(".sdm-quiz__question")).toHaveLength(3);
  });

  it("loads predefined quiz from catalog by quizId", () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "01-foundations-networking",
        shuffle: false,
      },
    });

    expect(wrapper.find(".sdm-quiz__title").text()).toBe(
      "Foundations: Networking & DNS"
    );
    expect(wrapper.findAll(".sdm-quiz__question")).toHaveLength(5);
  });

  it("loads predefined quiz using shorthand alias", () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "caching",
        shuffle: false,
      },
    });

    expect(wrapper.find(".sdm-quiz__title").text()).toBe(
      "Caching: Strategies & Stampede Prevention"
    );
  });

  it("toggles hint box visibility", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "hint-test",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    const hintBtn = wrapper.find(".sdm-quiz__hint-btn");
    expect(hintBtn.exists()).toBe(true);
    expect(wrapper.find(".sdm-quiz__hint-box").exists()).toBe(false);

    await hintBtn.trigger("click");
    expect(wrapper.find(".sdm-quiz__hint-box").exists()).toBe(true);
    expect(wrapper.find(".sdm-quiz__hint-box").text()).toContain(
      "Single letter for IPv4"
    );

    await hintBtn.trigger("click");
    expect(wrapper.find(".sdm-quiz__hint-box").exists()).toBe(false);
  });

  it("handles single-choice selection (radio behavior)", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "radio-test",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    const q1Options = wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option");

    expect(q1Options).toHaveLength(3);

    // Click first option
    await q1Options[0].trigger("click");
    expect(q1Options[0].classes()).toContain("is-selected");
    expect(q1Options[0].attributes("aria-checked")).toBe("true");

    // Click second option -> replaces first option
    await q1Options[1].trigger("click");
    expect(q1Options[0].classes()).not.toContain("is-selected");
    expect(q1Options[1].classes()).toContain("is-selected");
  });

  it("handles multi-select selection (checkbox behavior)", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "checkbox-test",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    const q3Options = wrapper
      .findAll(".sdm-quiz__question")[2]
      .findAll(".sdm-quiz__option");

    expect(q3Options).toHaveLength(3);

    // Select option 0
    await q3Options[0].trigger("click");
    expect(q3Options[0].classes()).toContain("is-selected");

    // Select option 2
    await q3Options[2].trigger("click");
    expect(q3Options[0].classes()).toContain("is-selected");
    expect(q3Options[2].classes()).toContain("is-selected");

    // Deselect option 0
    await q3Options[0].trigger("click");
    expect(q3Options[0].classes()).not.toContain("is-selected");
    expect(q3Options[2].classes()).toContain("is-selected");
  });

  it("disables submit button until at least one question is answered", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "submit-check",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    const submitBtn = wrapper.find(".sdm-quiz__submit-btn");
    expect(submitBtn.attributes("disabled")).toBeDefined();

    // Select one option
    const q1Options = wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option");
    await q1Options[0].trigger("click");

    expect(submitBtn.attributes("disabled")).toBeUndefined();
  });

  it("submits quiz, displays results, explanations, and score card", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "full-run",
        questions: sampleQuestions,
        shuffle: false,
        passingScore: 66,
      },
    });

    // Answer Q1 correctly (opt-1)
    await wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option")[1]
      .trigger("click");

    // Answer Q2 correctly (opt-0 = True)
    await wrapper
      .findAll(".sdm-quiz__question")[1]
      .findAll(".sdm-quiz__option")[0]
      .trigger("click");

    // Answer Q3 correctly (opt-0 and opt-2)
    const q3Opts = wrapper
      .findAll(".sdm-quiz__question")[2]
      .findAll(".sdm-quiz__option");
    await q3Opts[0].trigger("click");
    await q3Opts[2].trigger("click");

    // Submit
    const submitBtn = wrapper.find(".sdm-quiz__submit-btn");
    await submitBtn.trigger("click");

    // Submitted state verified
    expect(wrapper.find(".sdm-quiz__result-card").exists()).toBe(true);
    expect(wrapper.find(".sdm-quiz__score-num").text()).toBe("100%");
    expect(wrapper.find(".sdm-quiz__result-title").text()).toContain(
      "Outstanding"
    );

    // Explanations visible for all questions
    const explanations = wrapper.findAll(".sdm-quiz__explanation");
    expect(explanations).toHaveLength(3);
    expect(explanations[0].text()).toContain("A records map hostnames to IPv4");
  });

  it("dispatches sdm:quiz-passed with the quiz id when a quiz is passed (Task 3.2.1)", async () => {
    const spy = vi.spyOn(window, "dispatchEvent");
    const wrapper = mount(Quiz, {
      props: {
        quizId: "xp-quiz",
        questions: sampleQuestions,
        shuffle: false,
        passingScore: 66,
      },
    });

    await wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option")[1]
      .trigger("click");
    await wrapper
      .findAll(".sdm-quiz__question")[1]
      .findAll(".sdm-quiz__option")[0]
      .trigger("click");
    const q3 = wrapper
      .findAll(".sdm-quiz__question")[2]
      .findAll(".sdm-quiz__option");
    await q3[0].trigger("click");
    await q3[2].trigger("click");
    await wrapper.find(".sdm-quiz__submit-btn").trigger("click");

    const passed = spy.mock.calls
      .map((call) => call[0])
      .find((e) => e instanceof CustomEvent && e.type === QUIZ_PASSED_EVENT) as
      | CustomEvent
      | undefined;
    expect(passed).toBeDefined();
    expect(passed?.detail).toMatchObject({
      quizId: "xp-quiz",
      percentage: 100,
    });
    spy.mockRestore();
  });

  it("allows retaking the quiz via reset button", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "retake-test",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    // Answer and submit
    await wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option")[1]
      .trigger("click");
    await wrapper.find(".sdm-quiz__submit-btn").trigger("click");

    expect(wrapper.find(".sdm-quiz__result-card").exists()).toBe(true);

    // Click retake
    const retakeBtn = wrapper.find(".sdm-quiz__reset-btn");
    await retakeBtn.trigger("click");

    expect(wrapper.find(".sdm-quiz__result-card").exists()).toBe(false);
    expect(wrapper.find(".sdm-quiz__submit-btn").exists()).toBe(true);
  });

  it("displays previous best score pill on reload", () => {
    // Pre-seed storage
    window.localStorage.setItem(
      "sdm:quiz:records",
      JSON.stringify({
        records: {
          "seeded-quiz": {
            quizId: "seeded-quiz",
            score: 3,
            total: 3,
            percentage: 100,
            passed: true,
            completedAt: Date.now(),
            answers: {},
          },
        },
      })
    );

    const wrapper = mount(Quiz, {
      props: {
        quizId: "seeded-quiz",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    const savedPill = wrapper.find(".sdm-quiz__saved-pill");
    expect(savedPill.exists()).toBe(true);
    expect(savedPill.text()).toContain("Previous Best: 100%");
  });

  it("supports keyboard navigation (Enter and Space)", async () => {
    const wrapper = mount(Quiz, {
      props: {
        quizId: "keyboard-test",
        questions: sampleQuestions,
        shuffle: false,
      },
    });

    const opt = wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option")[0];

    await opt.trigger("keydown.enter");
    expect(opt.classes()).toContain("is-selected");

    const opt2 = wrapper
      .findAll(".sdm-quiz__question")[0]
      .findAll(".sdm-quiz__option")[1];

    await opt2.trigger("keydown.space");
    expect(opt2.classes()).toContain("is-selected");
    expect(opt.classes()).not.toContain("is-selected");
  });
});
