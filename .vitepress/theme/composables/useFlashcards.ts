import { ref, computed } from "vue";
import { fsrs, createEmptyCard, Rating, type State } from "ts-fsrs";
import type { Card } from "ts-fsrs";
import { FLASHCARDS_DATA, type FlashcardItem } from "../../../data/flashcards";

// `State` is only used as a type (see `as State` below). Importing/re-exporting
// it as a value made Rollup report "State is imported but never used".
export { Rating };
export type { Card, FlashcardItem, State };

export const FLASHCARDS_STORAGE_KEY = "sdm:flashcards:cards";
export const FLASHCARDS_DAILY_KEY = "sdm:flashcards:daily";
export const DEFAULT_DAILY_GOAL = 10;

export interface StoredCardRecord {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps?: number;
  state: number;
  last_review?: string;
}

export interface DailyProgressRecord {
  date: string;
  reviewedToday: number;
  goal: number;
}

export interface ScheduledFlashcard extends FlashcardItem {
  card: Card;
  isDue: boolean;
  isNew: boolean;
}

/**
 * Returns today's date formatted as "YYYY-MM-DD" in local time.
 */
export function getTodayDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Safely deserializes a stored JSON card record into a ts-fsrs Card.
 */
export function storedToCard(record: StoredCardRecord): Card {
  return {
    due: new Date(record.due),
    stability: Number(record.stability) || 0,
    difficulty: Number(record.difficulty) || 0,
    scheduled_days: Number(record.scheduled_days) || 0,
    reps: Number(record.reps) || 0,
    lapses: Number(record.lapses) || 0,
    learning_steps: Number(record.learning_steps) || 0,
    state: (Number(record.state) || 0) as State,
    last_review: record.last_review ? new Date(record.last_review) : undefined,
  };
}

/**
 * Serializes a ts-fsrs Card into a plain JSON-safe object.
 */
export function cardToStored(card: Card): StoredCardRecord {
  return {
    due:
      card.due instanceof Date
        ? card.due.toISOString()
        : new Date(card.due).toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state,
    last_review: card.last_review
      ? card.last_review instanceof Date
        ? card.last_review.toISOString()
        : new Date(card.last_review).toISOString()
      : undefined,
  };
}

/**
 * Reads cards map from localStorage.
 */
export function loadStoredCards(): Record<string, StoredCardRecord> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(FLASHCARDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Persists cards map to localStorage.
 */
export function saveStoredCards(cards: Record<string, StoredCardRecord>): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(FLASHCARDS_STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // Storage quota or privacy sandbox errors
  }
}

/**
 * Reads daily review progress record from localStorage.
 * Automatically resets count if the stored date is not today.
 */
export function loadDailyProgress(
  todayStr: string = getTodayDateString(),
  defaultGoal: number = DEFAULT_DAILY_GOAL
): DailyProgressRecord {
  const fallback: DailyProgressRecord = {
    date: todayStr,
    reviewedToday: 0,
    goal: defaultGoal,
  };

  if (typeof localStorage === "undefined") return fallback;

  try {
    const raw = localStorage.getItem(FLASHCARDS_DAILY_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyProgressRecord>;
    if (!parsed || typeof parsed !== "object") return fallback;

    if (parsed.date !== todayStr) {
      const resetRecord: DailyProgressRecord = {
        date: todayStr,
        reviewedToday: 0,
        goal: Number(parsed.goal) || defaultGoal,
      };
      saveDailyProgress(resetRecord);
      return resetRecord;
    }

    return {
      date: todayStr,
      reviewedToday: Math.max(0, Number(parsed.reviewedToday) || 0),
      goal: Math.max(1, Number(parsed.goal) || defaultGoal),
    };
  } catch {
    return fallback;
  }
}

/**
 * Persists daily progress to localStorage.
 */
export function saveDailyProgress(record: DailyProgressRecord): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(FLASHCARDS_DAILY_KEY, JSON.stringify(record));
  } catch {
    // Storage quota or privacy sandbox errors
  }
}

export interface UseFlashcardsOptions {
  /** Custom card dataset (defaults to FLASHCARDS_DATA) */
  initialItems?: FlashcardItem[];
  /** Custom daily review goal (defaults to 10) */
  dailyGoal?: number;
}

/**
 * useFlashcards composable:
 * Drives spaced-repetition flashcards using the open-source FSRS algorithm (`ts-fsrs`).
 * Persists card scheduling, reviews, and a daily "review 10 cards" challenge in localStorage.
 */
export function useFlashcards(options: UseFlashcardsOptions = {}) {
  const items = options.initialItems ?? FLASHCARDS_DATA;
  const targetGoal = options.dailyGoal ?? DEFAULT_DAILY_GOAL;

  const f = fsrs();

  // Internal reactive state
  const storedCards = ref<Record<string, StoredCardRecord>>(loadStoredCards());
  const dailyProgress = ref<DailyProgressRecord>(
    loadDailyProgress(getTodayDateString(), targetGoal)
  );

  const selectedCategory = ref<string>("All");
  const reviewMode = ref<"due" | "all">("due");
  const currentIndex = ref<number>(0);
  const isFlipped = ref<boolean>(false);

  // Available categories
  const categories = computed<string[]>(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.category) set.add(item.category);
    }
    return ["All", ...Array.from(set).sort()];
  });

  // Scheduled cards mapped from catalog + stored records
  const allScheduledCards = computed<ScheduledFlashcard[]>(() => {
    const now = new Date();
    const records = storedCards.value;

    return items.map((item) => {
      const record = records[item.id];
      const card: Card = record ? storedToCard(record) : createEmptyCard(now);

      const isNew = card.reps === 0;
      const isDue = isNew || new Date(card.due).getTime() <= now.getTime();

      return {
        ...item,
        card,
        isDue,
        isNew,
      };
    });
  });

  // Filter by category
  const filteredCards = computed<ScheduledFlashcard[]>(() => {
    if (selectedCategory.value === "All") {
      return allScheduledCards.value;
    }
    return allScheduledCards.value.filter(
      (c) => c.category === selectedCategory.value
    );
  });

  // Due queue: items due for review (or new), sorted with oldest due first, then new
  const dueQueue = computed<ScheduledFlashcard[]>(() => {
    const dueList = filteredCards.value.filter((c) => c.isDue);
    return dueList.sort((a, b) => {
      // If both are reviewed cards, sort by due date ascending
      if (!a.isNew && !b.isNew) {
        return new Date(a.card.due).getTime() - new Date(b.card.due).getTime();
      }
      // Put reviewed due cards ahead of brand-new cards
      if (!a.isNew && b.isNew) return -1;
      if (a.isNew && !b.isNew) return 1;
      return 0;
    });
  });

  // Active queue based on review mode
  const activeQueue = computed<ScheduledFlashcard[]>(() => {
    if (reviewMode.value === "all") {
      return filteredCards.value;
    }
    return dueQueue.value;
  });

  // Current active card
  const currentCard = computed<ScheduledFlashcard | null>(() => {
    const queue = activeQueue.value;
    if (queue.length === 0) return null;
    const safeIndex = Math.min(
      Math.max(0, currentIndex.value),
      queue.length - 1
    );
    return queue[safeIndex] || null;
  });

  // Summary statistics
  const stats = computed(() => {
    const all = allScheduledCards.value;
    const total = all.length;
    const dueCount = all.filter((c) => c.isDue).length;
    const learnedCount = all.filter((c) => c.card.reps > 0).length;
    const newCount = all.filter((c) => c.isNew).length;

    return {
      total,
      dueCount,
      learnedCount,
      newCount,
      reviewedToday: dailyProgress.value.reviewedToday,
      dailyGoal: dailyProgress.value.goal,
    };
  });

  // Daily goal progress details
  const dailyStatus = computed(() => {
    const reviewed = dailyProgress.value.reviewedToday;
    const goal = dailyProgress.value.goal;
    const remaining = Math.max(0, goal - reviewed);
    const percent = Math.min(100, Math.round((reviewed / goal) * 100));
    const isGoalMet = reviewed >= goal;

    const prompt = isGoalMet
      ? `🎉 Daily Goal Met! You reviewed ${reviewed}/${goal} cards today.`
      : `🎯 Daily Goal: Review 10 flashcards (${reviewed}/${goal} completed today)`;

    return {
      reviewedToday: reviewed,
      goal,
      remaining,
      percent,
      isGoalMet,
      prompt,
    };
  });

  // Actions
  function flip(): void {
    isFlipped.value = !isFlipped.value;
  }

  function nextCard(): void {
    isFlipped.value = false;
    const max = activeQueue.value.length - 1;
    if (currentIndex.value < max) {
      currentIndex.value++;
    } else {
      currentIndex.value = 0;
    }
  }

  function prevCard(): void {
    isFlipped.value = false;
    if (currentIndex.value > 0) {
      currentIndex.value--;
    } else {
      currentIndex.value = Math.max(0, activeQueue.value.length - 1);
    }
  }

  function setCategory(cat: string): void {
    selectedCategory.value = cat;
    currentIndex.value = 0;
    isFlipped.value = false;
  }

  function setReviewMode(mode: "due" | "all"): void {
    reviewMode.value = mode;
    currentIndex.value = 0;
    isFlipped.value = false;
  }

  /**
   * Reviews the specified card (or the current card) with an FSRS Rating.
   * Ratings:
   *   Again = 1 (complete lapse / forgot)
   *   Hard  = 2 (recalled with significant effort)
   *   Good  = 3 (recalled with reasonable effort - standard)
   *   Easy  = 4 (instant, effortless recall)
   */
  function reviewCard(
    cardId: string,
    rating: Rating,
    now: Date = new Date()
  ): {
    updatedCard: Card;
    justCompletedDailyGoal: boolean;
  } {
    const existingRecord = storedCards.value[cardId];
    const baseCard: Card = existingRecord
      ? storedToCard(existingRecord)
      : createEmptyCard(now);

    // Call ts-fsrs scheduler
    const repeatRecord = f.repeat(baseCard, now);
    // IPreview is deprecated in ts-fsrs and exposes no index signature;
    // at runtime it is a Record<Rating, RecordLogItem>.
    const updatedCard = (
      repeatRecord as unknown as Record<number, { card: Card }>
    )[rating].card;

    // Save updated card
    const newStored = {
      ...storedCards.value,
      [cardId]: cardToStored(updatedCard),
    };
    storedCards.value = newStored;
    saveStoredCards(newStored);

    // Update daily review count
    const todayStr = getTodayDateString(now);
    const currentDaily = loadDailyProgress(todayStr, targetGoal);
    const prevCount = currentDaily.reviewedToday;
    const newCount = prevCount + 1;
    const updatedDaily: DailyProgressRecord = {
      date: todayStr,
      reviewedToday: newCount,
      goal: currentDaily.goal,
    };
    dailyProgress.value = updatedDaily;
    saveDailyProgress(updatedDaily);

    const justCompletedDailyGoal =
      prevCount < targetGoal && newCount >= targetGoal;

    // Reset flip for next card
    isFlipped.value = false;

    // Ensure index stays in valid range
    if (currentIndex.value >= activeQueue.value.length) {
      currentIndex.value = Math.max(0, activeQueue.value.length - 1);
    }

    return {
      updatedCard,
      justCompletedDailyGoal,
    };
  }

  /**
   * Clears stored cards and daily progress from localStorage.
   */
  function resetAll(): void {
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.removeItem(FLASHCARDS_STORAGE_KEY);
        localStorage.removeItem(FLASHCARDS_DAILY_KEY);
      } catch {
        // Ignored
      }
    }
    storedCards.value = {};
    dailyProgress.value = {
      date: getTodayDateString(),
      reviewedToday: 0,
      goal: targetGoal,
    };
    currentIndex.value = 0;
    isFlipped.value = false;
  }

  return {
    items,
    allScheduledCards,
    filteredCards,
    dueQueue,
    activeQueue,
    currentCard,
    currentIndex,
    isFlipped,
    selectedCategory,
    categories,
    reviewMode,
    stats,
    dailyStatus,
    // Operations
    flip,
    nextCard,
    prevCard,
    setCategory,
    setReviewMode,
    reviewCard,
    resetAll,
  };
}
