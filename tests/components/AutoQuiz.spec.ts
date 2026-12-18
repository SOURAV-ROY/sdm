import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import PageCompletion from "../../.vitepress/theme/components/PageCompletion.vue";
import {
  ALL_QUIZZES,
  PAGE_QUIZ_MAP,
  getQuizForPage,
  getPredefinedQuiz,
} from "../../data/quizzes";

describe("Auto-Generated Quizzes (Task 3.1.2)", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("Quiz Data Integrity (5 questions per quiz)", () => {
    it("has 10 predefined quiz catalogs", () => {
      const quizIds = Object.keys(ALL_QUIZZES);
      expect(quizIds.length).toBe(10);
    });

    it("verifies every predefined quiz has exactly 5 high-quality questions", () => {
      for (const [quizId, quiz] of Object.entries(ALL_QUIZZES)) {
        expect(quiz.id).toBe(quizId);
        expect(quiz.title.length).toBeGreaterThan(0);
        expect(quiz.description.length).toBeGreaterThan(0);
        expect(
          quiz.questions.length,
          `Quiz ${quizId} must have exactly 5 questions`
        ).toBe(5);

        for (const [idx, q] of quiz.questions.entries()) {
          expect(q.id, `Quiz ${quizId} Q${idx + 1} has id`).toBeTruthy();
          expect(
            q.question.length,
            `Quiz ${quizId} Q${idx + 1} has question`
          ).toBeGreaterThan(10);
          expect(
            q.explanation.length,
            `Quiz ${quizId} Q${idx + 1} has explanation`
          ).toBeGreaterThan(10);

          if (q.type === "boolean") {
            expect(typeof q.answer).toBe("boolean");
          } else {
            expect(
              q.options?.length,
              `Quiz ${quizId} Q${idx + 1} has >= 2 options`
            ).toBeGreaterThanOrEqual(2);

            if (Array.isArray(q.answer)) {
              expect(q.answer.length).toBeGreaterThan(0);
              for (const ans of q.answer) {
                expect(ans).toBeGreaterThanOrEqual(0);
                expect(ans).toBeLessThan(q.options!.length);
              }
            } else {
              expect(typeof q.answer).toBe("number");
              expect(q.answer).toBeGreaterThanOrEqual(0);
              expect(q.answer).toBeLessThan(q.options!.length);
            }
          }
        }
      }
    });

    it("resolves quizzes via canonical paths using getQuizForPage", () => {
      const paths = [
        "01-foundations/networking",
        "01-foundations/clustering-fundamentals",
        "02-scalability/load-balancing",
        "03-databases/database-sharding",
        "04-caching/caching",
        "05-messaging/dead-letter-queues",
        "06-microservices/distributed-systems",
        "07-real-world-systems/rate-limiter",
        "09-design-patterns/bloom-filters",
        "12-interview-prep/system-design-framework",
      ];

      for (const p of paths) {
        const quiz = getQuizForPage(p);
        expect(quiz, `Expected path ${p} to resolve to a quiz`).not.toBeNull();
        expect(quiz?.questions.length).toBe(5);
      }
    });
  });

  describe("PageCompletion Auto-Quiz Mounting & De-duplication", () => {
    it("renders the auto-quiz when no inline quiz exists on the page", () => {
      const wrapper = mount(PageCompletion, {
        props: {
          path: "02-scalability/load-balancing",
        },
      });

      expect(wrapper.vm.shouldRenderAutoQuiz).toBe(true);
      expect(wrapper.find(".sdm-auto-quiz").exists()).toBe(true);
      expect(wrapper.find(".sdm-auto-quiz-count").text()).toBe("5 Questions");
    });

    it("suppresses auto-quiz when an inline quiz is detected in document content", () => {
      // Simulate document content with an inline quiz
      const docContent = document.createElement("div");
      docContent.className = "VPDoc";
      docContent.innerHTML = `
        <div class="content">
          <div class="sdm-quiz">Inline markdown quiz</div>
        </div>
      `;
      document.body.appendChild(docContent);

      const wrapper = mount(PageCompletion, {
        props: {
          path: "02-scalability/load-balancing",
        },
        attachTo: document.body,
      });

      // Because an inline quiz is detected, auto-quiz should be suppressed to avoid duplicates
      expect(wrapper.vm.shouldRenderAutoQuiz).toBe(false);
      expect(wrapper.find(".sdm-auto-quiz").exists()).toBe(false);

      wrapper.unmount();
    });
  });
});
