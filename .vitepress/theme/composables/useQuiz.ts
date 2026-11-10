import { computed, ref, unref, watch, type MaybeRefOrGetter } from "vue";

/**
 * Question types supported by the Quiz system.
 * - single: Single-choice / multiple-choice with 1 correct answer (radio behavior)
 * - multiple: Multi-select question where 1 or more options must be selected (checkbox behavior)
 * - boolean: True / False question
 */
export type QuestionType = "single" | "multiple" | "boolean";

export interface RawQuizOption {
  id?: string | number;
  text: string;
}

export type QuizOptionInput = string | RawQuizOption;

export interface NormalizedOption {
  id: string;
  text: string;
  originalIndex: number;
}

export interface QuizQuestion {
  id: string | number;
  question: string;
  type?: QuestionType;
  options?: QuizOptionInput[];
  /** Correct answer(s): option index, ID/text, boolean, or a mixed array of indices and ID/text. */
  answer: number | boolean | string | Array<number | string>;
  explanation: string;
  hint?: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
}

export interface NormalizedQuestion {
  id: string;
  question: string;
  type: QuestionType;
  options: NormalizedOption[];
  correctAnswerIds: string[];
  explanation: string;
  hint?: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
}

export interface QuestionResult {
  questionId: string;
  isCorrect: boolean;
  selectedIds: string[];
  correctIds: string[];
  explanation: string;
}

export interface QuizScore {
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
}

export interface QuizRecord {
  quizId: string;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  completedAt: number;
  answers: Record<string, string[]>;
}

export interface QuizStorageState {
  records: Record<string, QuizRecord>;
}

/** LocalStorage key for storing quiz completion scores and history */
export const QUIZ_STORAGE_KEY = "sdm:quiz:records";

/** Default threshold for passing a quiz */
export const DEFAULT_PASSING_SCORE = 70;

/** Check if localStorage is available in the current runtime */
export function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

/**
 * Normalizes an option input (string or object) into a consistent NormalizedOption.
 */
export function normalizeOption(
  raw: QuizOptionInput,
  index: number
): NormalizedOption {
  if (typeof raw === "string") {
    return {
      id: `opt-${index}`,
      text: raw.trim(),
      originalIndex: index,
    };
  }
  const id = raw.id !== undefined ? String(raw.id) : `opt-${index}`;
  return {
    id,
    text: String(raw.text || "").trim(),
    originalIndex: index,
  };
}

/**
 * Resolves the QuestionType if not explicitly supplied.
 */
export function inferQuestionType(
  rawType: QuestionType | undefined,
  answer: QuizQuestion["answer"]
): QuestionType {
  if (rawType && ["single", "multiple", "boolean"].includes(rawType)) {
    return rawType;
  }
  if (typeof answer === "boolean") {
    return "boolean";
  }
  if (Array.isArray(answer)) {
    return "multiple";
  }
  return "single";
}

/**
 * Normalizes a raw QuizQuestion into a strictly validated NormalizedQuestion.
 */
export function normalizeQuestion(
  q: QuizQuestion,
  index: number = 0
): NormalizedQuestion {
  const id = q.id !== undefined ? String(q.id) : `q-${index}`;
  const question = String(q.question || "").trim();
  const type = inferQuestionType(q.type, q.answer);

  // Generate options
  let optionsRaw: QuizOptionInput[] = [];
  if (type === "boolean") {
    optionsRaw =
      Array.isArray(q.options) && q.options.length >= 2
        ? q.options
        : ["True", "False"];
  } else if (Array.isArray(q.options)) {
    optionsRaw = q.options;
  }

  const options = optionsRaw.map((opt, i) => normalizeOption(opt, i));

  // Resolve correct answer IDs based on question type and answer format
  const correctAnswerIds: string[] = [];

  const matchOption = (
    val: number | string | boolean
  ): NormalizedOption | undefined => {
    if (typeof val === "boolean") {
      const targetText = val ? "true" : "false";
      return options.find((o) => o.text.toLowerCase() === targetText);
    }
    if (typeof val === "number") {
      return (
        options.find((o) => o.originalIndex === val) ||
        options.find((o) => o.id === `opt-${val}`)
      );
    }
    const str = String(val).trim().toLowerCase();
    return (
      options.find((o) => o.id.toLowerCase() === str) ||
      options.find((o) => o.text.toLowerCase() === str)
    );
  };

  if (Array.isArray(q.answer)) {
    for (const item of q.answer) {
      const match = matchOption(item);
      if (match && !correctAnswerIds.includes(match.id)) {
        correctAnswerIds.push(match.id);
      }
    }
  } else {
    const match = matchOption(q.answer);
    if (match) {
      correctAnswerIds.push(match.id);
    }
  }

  // Fallback: if no match found and options exist, default to first option
  if (correctAnswerIds.length === 0 && options.length > 0) {
    correctAnswerIds.push(options[0].id);
  }

  return {
    id,
    question,
    type,
    options,
    correctAnswerIds,
    explanation: String(q.explanation || "").trim(),
    hint: q.hint ? String(q.hint).trim() : undefined,
    difficulty: q.difficulty,
  };
}

/**
 * Shuffles an array of options using the Fisher-Yates algorithm.
 * When shuffle is false, returns an identical copy.
 */
export function shuffleOptions(
  options: NormalizedOption[],
  shouldShuffle: boolean = true
): NormalizedOption[] {
  const result = [...options];
  if (!shouldShuffle || result.length <= 1) {
    return result;
  }
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Checks if the user's selected option IDs match the correct answers for a question.
 */
export function isAnswerCorrect(
  selectedIds: string[],
  correctIds: string[],
  type: QuestionType = "single"
): boolean {
  if (selectedIds.length === 0 || correctIds.length === 0) {
    return false;
  }
  if (type === "single" || type === "boolean") {
    return (
      selectedIds.length === 1 &&
      correctIds.length === 1 &&
      selectedIds[0] === correctIds[0]
    );
  }
  // For multiple-choice: must match exact set
  if (selectedIds.length !== correctIds.length) {
    return false;
  }
  const correctSet = new Set(correctIds);
  return selectedIds.every((id) => correctSet.has(id));
}

/**
 * Calculates score and percentage metrics from question results.
 */
export function calculateScore(
  results: QuestionResult[],
  passingScorePercent: number = DEFAULT_PASSING_SCORE
): QuizScore {
  const total = results.length;
  const score = results.filter((r) => r.isCorrect).length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const passed = percentage >= passingScorePercent;
  return { score, total, percentage, passed };
}

/**
 * Safe localStorage reader for quiz history.
 */
export function readQuizStorage(): QuizStorageState {
  if (!hasLocalStorage()) {
    return { records: {} };
  }
  try {
    const raw = window.localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return { records: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.records) {
      return parsed as QuizStorageState;
    }
    return { records: {} };
  } catch {
    return { records: {} };
  }
}

/**
 * Safe localStorage writer for a single quiz completion record.
 */
export function saveQuizRecord(record: QuizRecord): void {
  if (!hasLocalStorage()) return;
  try {
    const state = readQuizStorage();
    state.records[record.quizId] = record;
    window.localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or private browsing restrictions
  }
}

/**
 * Retrieves a saved quiz record by quiz ID.
 */
export function getQuizRecord(quizId: string): QuizRecord | null {
  const state = readQuizStorage();
  return state.records[quizId] || null;
}

/**
 * Clears all saved quiz history from localStorage.
 */
export function clearQuizStorage(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(QUIZ_STORAGE_KEY);
  } catch {
    // Storage disabled
  }
}

export interface UseQuizOptions {
  quizId: MaybeRefOrGetter<string>;
  questions: MaybeRefOrGetter<QuizQuestion[]>;
  shuffle?: MaybeRefOrGetter<boolean>;
  passingScore?: MaybeRefOrGetter<number>;
}

function resolveVal<T>(val: MaybeRefOrGetter<T> | undefined, fallback: T): T {
  if (val === undefined) return fallback;
  if (typeof val === "function") {
    return (val as () => T)();
  }
  return unref(val);
}

/**
 * Main useQuiz composable managing quiz state, answers, submissions, and persistence.
 */
export function useQuiz(options: UseQuizOptions) {
  const quizIdRef = computed(() =>
    String(resolveVal(options.quizId, "quiz-default"))
  );
  const shuffleRef = computed(() => Boolean(resolveVal(options.shuffle, true)));
  const passingScoreRef = computed(() => {
    const val = resolveVal(options.passingScore, DEFAULT_PASSING_SCORE);
    return typeof val === "number" && !isNaN(val) ? val : DEFAULT_PASSING_SCORE;
  });

  // Normalized canonical questions
  const normalizedQuestions = computed(() => {
    const raw = resolveVal(options.questions, []) || [];
    return raw.map((q, idx) => normalizeQuestion(q, idx));
  });

  // Display questions with option shuffling
  const displayQuestions = ref<NormalizedQuestion[]>([]);

  function refreshDisplayQuestions() {
    displayQuestions.value = normalizedQuestions.value.map((q) => ({
      ...q,
      options: shuffleOptions(q.options, shuffleRef.value),
    }));
  }

  // Reactive user answers: questionId -> array of selected optionIds
  const userAnswers = ref<Record<string, string[]>>({});
  const isSubmitted = ref(false);
  const showHints = ref<Record<string, boolean>>({});
  const savedRecord = ref<QuizRecord | null>(null);

  // Sync / initialize questions when inputs change
  watch(
    normalizedQuestions,
    () => {
      refreshDisplayQuestions();
      resetQuiz(false);
      loadSavedRecord();
    },
    { immediate: true }
  );

  function loadSavedRecord() {
    savedRecord.value = getQuizRecord(quizIdRef.value);
  }

  function isAnswered(questionId: string): boolean {
    const ans = userAnswers.value[questionId];
    return Array.isArray(ans) && ans.length > 0;
  }

  const answeredCount = computed(() => {
    return normalizedQuestions.value.filter((q) => isAnswered(q.id)).length;
  });

  const allAnswered = computed(() => {
    return (
      normalizedQuestions.value.length > 0 &&
      answeredCount.value === normalizedQuestions.value.length
    );
  });

  function selectOption(questionId: string, optionId: string): void {
    if (isSubmitted.value) return; // Prevent edits after submission

    const question = normalizedQuestions.value.find((q) => q.id === questionId);
    if (!question) return;

    const current = userAnswers.value[questionId] || [];

    if (question.type === "multiple") {
      if (current.includes(optionId)) {
        userAnswers.value[questionId] = current.filter((id) => id !== optionId);
      } else {
        userAnswers.value[questionId] = [...current, optionId];
      }
    } else {
      // single or boolean: radio behavior
      userAnswers.value[questionId] = [optionId];
    }
  }

  function toggleHint(questionId: string): void {
    showHints.value[questionId] = !showHints.value[questionId];
  }

  const results = computed<QuestionResult[]>(() => {
    return normalizedQuestions.value.map((q) => {
      const selectedIds = userAnswers.value[q.id] || [];
      const isCorrect = isAnswerCorrect(
        selectedIds,
        q.correctAnswerIds,
        q.type
      );
      return {
        questionId: q.id,
        isCorrect,
        selectedIds,
        correctIds: q.correctAnswerIds,
        explanation: q.explanation,
      };
    });
  });

  const score = computed<QuizScore>(() => {
    return calculateScore(results.value, passingScoreRef.value);
  });

  function submitQuiz(): QuizScore {
    isSubmitted.value = true;
    const finalScore = score.value;

    const record: QuizRecord = {
      quizId: quizIdRef.value,
      score: finalScore.score,
      total: finalScore.total,
      percentage: finalScore.percentage,
      passed: finalScore.passed,
      completedAt: Date.now(),
      answers: { ...userAnswers.value },
    };

    saveQuizRecord(record);
    savedRecord.value = record;
    return finalScore;
  }

  function resetQuiz(reshuffle: boolean = true): void {
    userAnswers.value = {};
    isSubmitted.value = false;
    showHints.value = {};
    if (reshuffle && shuffleRef.value) {
      refreshDisplayQuestions();
    }
  }

  return {
    quizId: quizIdRef,
    questions: displayQuestions,
    userAnswers,
    isSubmitted,
    showHints,
    savedRecord,
    answeredCount,
    allAnswered,
    results,
    score,
    isAnswered,
    selectOption,
    toggleHint,
    submitQuiz,
    resetQuiz,
    refreshDisplayQuestions,
    loadSavedRecord,
  };
}
