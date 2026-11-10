import { beforeEach, describe, expect, it } from "vitest";
import {
  calculateScore,
  clearQuizStorage,
  getQuizRecord,
  inferQuestionType,
  isAnswerCorrect,
  normalizeOption,
  normalizeQuestion,
  readQuizStorage,
  saveQuizRecord,
  shuffleOptions,
  useQuiz,
  QUIZ_STORAGE_KEY,
  type QuizQuestion,
} from "../../.vitepress/theme/composables/useQuiz";

describe("useQuiz — pure helpers", () => {
  beforeEach(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  });

  describe("normalizeOption", () => {
    it("normalizes a string option", () => {
      const opt = normalizeOption("  DNS Record  ", 0);
      expect(opt).toEqual({
        id: "opt-0",
        text: "DNS Record",
        originalIndex: 0,
      });
    });

    it("normalizes an object option with custom id", () => {
      const opt = normalizeOption({ id: "custom-1", text: "Load Balancer" }, 2);
      expect(opt).toEqual({
        id: "custom-1",
        text: "Load Balancer",
        originalIndex: 2,
      });
    });

    it("generates fallback id when object lacks id", () => {
      const opt = normalizeOption({ text: "Message Queue" }, 3);
      expect(opt).toEqual({
        id: "opt-3",
        text: "Message Queue",
        originalIndex: 3,
      });
    });
  });

  describe("inferQuestionType", () => {
    it("honors explicit valid types", () => {
      expect(inferQuestionType("multiple", 0)).toBe("multiple");
      expect(inferQuestionType("boolean", 1)).toBe("boolean");
      expect(inferQuestionType("single", [0, 1])).toBe("single");
    });

    it("infers boolean from boolean answer", () => {
      expect(inferQuestionType(undefined, true)).toBe("boolean");
      expect(inferQuestionType(undefined, false)).toBe("boolean");
    });

    it("infers multiple from array answer", () => {
      expect(inferQuestionType(undefined, [0, 1])).toBe("multiple");
      expect(inferQuestionType(undefined, ["A", "B"])).toBe("multiple");
    });

    it("defaults to single for scalar answer", () => {
      expect(inferQuestionType(undefined, 2)).toBe("single");
      expect(inferQuestionType(undefined, "Option A")).toBe("single");
    });
  });

  describe("normalizeQuestion", () => {
    it("normalizes single-choice question with index answer", () => {
      const raw: QuizQuestion = {
        id: "q1",
        question: "What is an A record?",
        type: "single",
        options: ["IPv4", "IPv6", "Alias"],
        answer: 0,
        explanation: "Maps to IPv4.",
      };
      const normalized = normalizeQuestion(raw, 0);
      expect(normalized.id).toBe("q1");
      expect(normalized.type).toBe("single");
      expect(normalized.options).toHaveLength(3);
      expect(normalized.correctAnswerIds).toEqual(["opt-0"]);
      expect(normalized.explanation).toBe("Maps to IPv4.");
    });

    it("normalizes single-choice with text answer match", () => {
      const raw: QuizQuestion = {
        id: "q2",
        question: "Which port does HTTPS use?",
        options: ["80", "443", "8080"],
        answer: "443",
        explanation: "HTTPS default port is 443.",
      };
      const normalized = normalizeQuestion(raw, 1);
      expect(normalized.correctAnswerIds).toEqual(["opt-1"]);
    });

    it("normalizes boolean question with default True/False options", () => {
      const raw: QuizQuestion = {
        id: "q-bool",
        question: "TCP provides reliable, ordered byte streams.",
        answer: true,
        explanation: "TCP uses ACKs and sequence numbers.",
      };
      const normalized = normalizeQuestion(raw, 2);
      expect(normalized.type).toBe("boolean");
      expect(normalized.options).toEqual([
        { id: "opt-0", text: "True", originalIndex: 0 },
        { id: "opt-1", text: "False", originalIndex: 1 },
      ]);
      expect(normalized.correctAnswerIds).toEqual(["opt-0"]);
    });

    it("normalizes multi-select question with array answers", () => {
      const raw: QuizQuestion = {
        id: "q-multi",
        question: "Select ACID properties:",
        type: "multiple",
        options: ["Atomicity", "Availability", "Consistency", "Durability"],
        answer: [0, 2, "Durability"],
        explanation: "Availability is part of CAP.",
        hint: "3 correct choices",
      };
      const normalized = normalizeQuestion(raw, 3);
      expect(normalized.type).toBe("multiple");
      expect(normalized.correctAnswerIds).toEqual(["opt-0", "opt-2", "opt-3"]);
      expect(normalized.hint).toBe("3 correct choices");
    });

    it("provides fallback to first option if answer has no match", () => {
      const raw: QuizQuestion = {
        id: "q-orphan",
        question: "Unmatched answer",
        options: ["Option 1", "Option 2"],
        answer: "Non-existent",
        explanation: "Fallback",
      };
      const normalized = normalizeQuestion(raw, 4);
      expect(normalized.correctAnswerIds).toEqual(["opt-0"]);
    });
  });

  describe("shuffleOptions", () => {
    it("returns same options when shuffle is false", () => {
      const options = [
        { id: "a", text: "A", originalIndex: 0 },
        { id: "b", text: "B", originalIndex: 1 },
      ];
      const result = shuffleOptions(options, false);
      expect(result).toEqual(options);
    });

    it("preserves all original elements when shuffled", () => {
      const options = [
        { id: "1", text: "One", originalIndex: 0 },
        { id: "2", text: "Two", originalIndex: 1 },
        { id: "3", text: "Three", originalIndex: 2 },
        { id: "4", text: "Four", originalIndex: 3 },
      ];
      const result = shuffleOptions(options, true);
      expect(result).toHaveLength(4);
      expect(result.map((o) => o.id).sort()).toEqual(["1", "2", "3", "4"]);
    });
  });

  describe("isAnswerCorrect", () => {
    it("validates single choice answers", () => {
      expect(isAnswerCorrect(["opt-1"], ["opt-1"], "single")).toBe(true);
      expect(isAnswerCorrect(["opt-0"], ["opt-1"], "single")).toBe(false);
      expect(isAnswerCorrect([], ["opt-1"], "single")).toBe(false);
      expect(isAnswerCorrect(["opt-1", "opt-2"], ["opt-1"], "single")).toBe(
        false
      );
    });

    it("validates boolean answers", () => {
      expect(isAnswerCorrect(["opt-0"], ["opt-0"], "boolean")).toBe(true);
      expect(isAnswerCorrect(["opt-1"], ["opt-0"], "boolean")).toBe(false);
    });

    it("validates multiple choice answers (exact set match)", () => {
      expect(
        isAnswerCorrect(["opt-0", "opt-2"], ["opt-0", "opt-2"], "multiple")
      ).toBe(true);
      expect(
        isAnswerCorrect(["opt-2", "opt-0"], ["opt-0", "opt-2"], "multiple")
      ).toBe(true);
      // missing one
      expect(isAnswerCorrect(["opt-0"], ["opt-0", "opt-2"], "multiple")).toBe(
        false
      );
      // extra wrong one
      expect(
        isAnswerCorrect(
          ["opt-0", "opt-1", "opt-2"],
          ["opt-0", "opt-2"],
          "multiple"
        )
      ).toBe(false);
    });
  });

  describe("calculateScore", () => {
    it("computes score, percentage and pass status", () => {
      const results = [
        {
          questionId: "q1",
          isCorrect: true,
          selectedIds: ["opt-0"],
          correctIds: ["opt-0"],
          explanation: "",
        },
        {
          questionId: "q2",
          isCorrect: true,
          selectedIds: ["opt-1"],
          correctIds: ["opt-1"],
          explanation: "",
        },
        {
          questionId: "q3",
          isCorrect: false,
          selectedIds: ["opt-0"],
          correctIds: ["opt-1"],
          explanation: "",
        },
      ];
      const score = calculateScore(results, 60);
      expect(score).toEqual({
        score: 2,
        total: 3,
        percentage: 67,
        passed: true,
      });

      // With 70% threshold, 67% fails
      const scoreStrict = calculateScore(results, 70);
      expect(scoreStrict.passed).toBe(false);
    });

    it("handles empty results safely", () => {
      const score = calculateScore([]);
      expect(score).toEqual({
        score: 0,
        total: 0,
        percentage: 0,
        passed: false,
      });
    });
  });

  describe("localStorage persistence", () => {
    it("saves and retrieves quiz record", () => {
      const record = {
        quizId: "test-quiz",
        score: 4,
        total: 5,
        percentage: 80,
        passed: true,
        completedAt: 1700000000000,
        answers: { q1: ["opt-0"] },
      };

      saveQuizRecord(record);
      const retrieved = getQuizRecord("test-quiz");
      expect(retrieved).toEqual(record);

      expect(getQuizRecord("non-existent")).toBeNull();
    });

    it("clears storage cleanly", () => {
      saveQuizRecord({
        quizId: "q1",
        score: 1,
        total: 1,
        percentage: 100,
        passed: true,
        completedAt: 1,
        answers: {},
      });
      clearQuizStorage();
      expect(readQuizStorage()).toEqual({ records: {} });
    });

    it("handles corrupted storage gracefully", () => {
      window.localStorage.setItem(QUIZ_STORAGE_KEY, "invalid-json{{");
      expect(readQuizStorage()).toEqual({ records: {} });
    });
  });
});

describe("useQuiz — reactive composable", () => {
  const sampleQuestions: QuizQuestion[] = [
    {
      id: "q1",
      question: "Which layer of the OSI model does HTTP operate on?",
      type: "single",
      options: ["Layer 4", "Layer 7", "Layer 3"],
      answer: 1,
      explanation: "HTTP operates on Layer 7 (Application layer).",
      hint: "Application layer",
    },
    {
      id: "q2",
      question: "UDP guarantees delivery of packets.",
      type: "boolean",
      answer: false,
      explanation: "UDP is connectionless and does not guarantee delivery.",
    },
    {
      id: "q3",
      question: "Which of the following are NoSQL database types?",
      type: "multiple",
      options: ["Document", "Key-Value", "Graph", "Relational"],
      answer: [0, 1, 2],
      explanation: "Relational is SQL.",
    },
  ];

  beforeEach(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it("initializes with default unsubmitted state", () => {
    const quiz = useQuiz({
      quizId: "networking-101",
      questions: sampleQuestions,
      shuffle: false,
    });

    expect(quiz.quizId.value).toBe("networking-101");
    expect(quiz.questions.value).toHaveLength(3);
    expect(quiz.isSubmitted.value).toBe(false);
    expect(quiz.answeredCount.value).toBe(0);
    expect(quiz.allAnswered.value).toBe(false);
  });

  it("selects single and boolean options (radio behavior)", () => {
    const quiz = useQuiz({
      quizId: "networking-101",
      questions: sampleQuestions,
      shuffle: false,
    });

    quiz.selectOption("q1", "opt-0");
    expect(quiz.userAnswers.value["q1"]).toEqual(["opt-0"]);

    // Radio selection: replaces previous choice
    quiz.selectOption("q1", "opt-1");
    expect(quiz.userAnswers.value["q1"]).toEqual(["opt-1"]);

    // Boolean selection
    quiz.selectOption("q2", "opt-1");
    expect(quiz.userAnswers.value["q2"]).toEqual(["opt-1"]);
  });

  it("toggles multi-select options (checkbox behavior)", () => {
    const quiz = useQuiz({
      quizId: "networking-101",
      questions: sampleQuestions,
      shuffle: false,
    });

    quiz.selectOption("q3", "opt-0");
    quiz.selectOption("q3", "opt-1");
    expect(quiz.userAnswers.value["q3"]).toEqual(["opt-0", "opt-1"]);

    // Toggle off opt-0
    quiz.selectOption("q3", "opt-0");
    expect(quiz.userAnswers.value["q3"]).toEqual(["opt-1"]);
  });

  it("tracks hints toggling", () => {
    const quiz = useQuiz({
      quizId: "networking-101",
      questions: sampleQuestions,
    });

    expect(quiz.showHints.value["q1"]).toBeFalsy();
    quiz.toggleHint("q1");
    expect(quiz.showHints.value["q1"]).toBe(true);
    quiz.toggleHint("q1");
    expect(quiz.showHints.value["q1"]).toBe(false);
  });

  it("submits quiz, calculates score, and saves record to localStorage", () => {
    const quiz = useQuiz({
      quizId: "networking-101",
      questions: sampleQuestions,
      shuffle: false,
      passingScore: 66,
    });

    // Answer q1 correctly (opt-1)
    quiz.selectOption("q1", "opt-1");
    // Answer q2 correctly (opt-1 = False)
    quiz.selectOption("q2", "opt-1");
    // Answer q3 incorrectly (only selected opt-0, missed opt-1 and opt-2)
    quiz.selectOption("q3", "opt-0");

    expect(quiz.answeredCount.value).toBe(3);
    expect(quiz.allAnswered.value).toBe(true);

    const scoreResult = quiz.submitQuiz();
    expect(quiz.isSubmitted.value).toBe(true);
    expect(scoreResult.score).toBe(2);
    expect(scoreResult.total).toBe(3);
    expect(scoreResult.percentage).toBe(67);
    expect(scoreResult.passed).toBe(true);

    // Verify localStorage persistence
    const saved = getQuizRecord("networking-101");
    expect(saved).not.toBeNull();
    expect(saved?.percentage).toBe(67);
    expect(quiz.savedRecord.value?.percentage).toBe(67);

    // After submission, options cannot be changed
    quiz.selectOption("q1", "opt-0");
    expect(quiz.userAnswers.value["q1"]).toEqual(["opt-1"]);
  });

  it("resets quiz and enables new attempt", () => {
    const quiz = useQuiz({
      quizId: "networking-101",
      questions: sampleQuestions,
      shuffle: false,
    });

    quiz.selectOption("q1", "opt-1");
    quiz.submitQuiz();
    expect(quiz.isSubmitted.value).toBe(true);

    quiz.resetQuiz(false);
    expect(quiz.isSubmitted.value).toBe(false);
    expect(quiz.userAnswers.value).toEqual({});
    expect(quiz.answeredCount.value).toBe(0);

    // Can select again
    quiz.selectOption("q1", "opt-0");
    expect(quiz.userAnswers.value["q1"]).toEqual(["opt-0"]);
  });
});
