import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  useFlashcards,
  getTodayDateString,
  storedToCard,
  cardToStored,
  loadDailyProgress,
  saveDailyProgress,
  FLASHCARDS_STORAGE_KEY,
  FLASHCARDS_DAILY_KEY,
  Rating,
} from "../../.vitepress/theme/composables/useFlashcards";
import { State } from "ts-fsrs";
import type { FlashcardItem } from "../../data/flashcards";

const MOCK_ITEMS: FlashcardItem[] = [
  {
    id: "fc-test-1",
    term: "CAP Theorem",
    category: "Foundations",
    question: "What does CAP state?",
    definition: "Consistency, Availability, Partition Tolerance.",
    keyInsight: "Partitions are inevitable.",
    tradeOff: "CP vs AP.",
  },
  {
    id: "fc-test-2",
    term: "Consistent Hashing",
    category: "Scalability",
    question: "What is Consistent Hashing?",
    definition: "Ring based hashing.",
    keyInsight: "Only K/N keys remapped on node change.",
    tradeOff: "Requires virtual nodes.",
  },
  {
    id: "fc-test-3",
    term: "Write-Ahead Logging",
    category: "Databases",
    question: "What is WAL?",
    definition: "Log changes before applying to data files.",
    keyInsight: "Enables crash recovery and atomicity.",
    tradeOff: "Extra write I/O.",
  },
];

describe("useFlashcards Composable", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe("Helper Functions", () => {
    it("getTodayDateString formats date correctly as YYYY-MM-DD", () => {
      const fixedDate = new Date("2026-03-15T12:00:00Z");
      const result = getTodayDateString(fixedDate);
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it("converts between ts-fsrs Card and StoredCardRecord", () => {
      const now = new Date("2026-01-01T00:00:00Z");
      const card = {
        due: now,
        stability: 3.5,
        difficulty: 4.2,
        scheduled_days: 2,
        reps: 3,
        lapses: 0,
        learning_steps: 1,
        state: State.Review,
        last_review: now,
      };

      const stored = cardToStored(card);
      expect(stored.due).toBe(now.toISOString());
      expect(stored.stability).toBe(3.5);
      expect(stored.state).toBe(State.Review);

      const recovered = storedToCard(stored);
      expect(recovered.due.toISOString()).toBe(now.toISOString());
      expect(recovered.stability).toBe(3.5);
      expect(recovered.difficulty).toBe(4.2);
      expect(recovered.reps).toBe(3);
      expect(recovered.state).toBe(State.Review);
      expect(recovered.last_review?.toISOString()).toBe(now.toISOString());
    });

    it("resets daily progress when date changes", () => {
      // Setup yesterday's record
      saveDailyProgress({
        date: "2026-01-01",
        reviewedToday: 8,
        goal: 10,
      });

      // Load for today ("2026-01-02")
      const loaded = loadDailyProgress("2026-01-02", 10);
      expect(loaded.date).toBe("2026-01-02");
      expect(loaded.reviewedToday).toBe(0);
      expect(loaded.goal).toBe(10);
    });

    it("retains today's progress when date matches", () => {
      saveDailyProgress({
        date: "2026-01-02",
        reviewedToday: 5,
        goal: 10,
      });

      const loaded = loadDailyProgress("2026-01-02", 10);
      expect(loaded.date).toBe("2026-01-02");
      expect(loaded.reviewedToday).toBe(5);
    });
  });

  describe("Composable State & Operations", () => {
    it("initializes with default cards and empty stored records", () => {
      const { allScheduledCards, stats, dailyStatus } = useFlashcards({
        initialItems: MOCK_ITEMS,
        dailyGoal: 10,
      });

      expect(allScheduledCards.value.length).toBe(3);
      expect(stats.value.total).toBe(3);
      expect(stats.value.learnedCount).toBe(0);
      expect(stats.value.newCount).toBe(3);
      expect(stats.value.dueCount).toBe(3); // new cards are due initially
      expect(dailyStatus.value.reviewedToday).toBe(0);
      expect(dailyStatus.value.isGoalMet).toBe(false);
      expect(dailyStatus.value.prompt).toContain(
        "🎯 Daily Goal: Review 10 flashcards (0/10"
      );
    });

    it("allows flipping the card and cycling navigation", () => {
      const { currentCard, isFlipped, flip, nextCard, prevCard } =
        useFlashcards({
          initialItems: MOCK_ITEMS,
        });

      expect(isFlipped.value).toBe(false);
      flip();
      expect(isFlipped.value).toBe(true);
      flip();
      expect(isFlipped.value).toBe(false);

      expect(currentCard.value?.id).toBe("fc-test-1");
      nextCard();
      expect(currentCard.value?.id).toBe("fc-test-2");
      nextCard();
      expect(currentCard.value?.id).toBe("fc-test-3");
      nextCard();
      // Wraps around to start
      expect(currentCard.value?.id).toBe("fc-test-1");

      prevCard();
      // Wraps around to end
      expect(currentCard.value?.id).toBe("fc-test-3");
    });

    it("filters by category", () => {
      const { categories, setCategory, activeQueue, currentCard } =
        useFlashcards({
          initialItems: MOCK_ITEMS,
        });

      expect(categories.value).toEqual([
        "All",
        "Databases",
        "Foundations",
        "Scalability",
      ]);

      setCategory("Scalability");
      expect(activeQueue.value.length).toBe(1);
      expect(currentCard.value?.id).toBe("fc-test-2");

      setCategory("All");
      expect(activeQueue.value.length).toBe(3);
    });

    it("reviews a card with Rating.Good using FSRS algorithm", () => {
      const { reviewCard, stats, dailyStatus } = useFlashcards({
        initialItems: MOCK_ITEMS,
        dailyGoal: 10,
      });

      const now = new Date("2026-02-01T10:00:00Z");
      const result = reviewCard("fc-test-1", Rating.Good, now);

      expect(result.updatedCard.reps).toBe(1);
      expect(result.updatedCard.state).toBe(State.Learning);
      expect(result.updatedCard.stability).toBeGreaterThan(0);
      expect(result.justCompletedDailyGoal).toBe(false);

      // Verify localStorage was updated
      const rawStored = localStorage.getItem(FLASHCARDS_STORAGE_KEY);
      expect(rawStored).toBeTruthy();
      const parsed = JSON.parse(rawStored!);
      expect(parsed["fc-test-1"]).toBeDefined();
      expect(parsed["fc-test-1"].reps).toBe(1);

      // Verify daily progress updated
      expect(stats.value.reviewedToday).toBe(1);
      expect(dailyStatus.value.reviewedToday).toBe(1);
      expect(dailyStatus.value.percent).toBe(10);
      expect(dailyStatus.value.prompt).toContain("1/10 completed today");
    });

    it("signals when the daily goal of 10 cards is achieved", () => {
      const { reviewCard, dailyStatus } = useFlashcards({
        initialItems: MOCK_ITEMS,
        dailyGoal: 2, // low goal for testing trigger
      });

      const now = new Date("2026-02-01T10:00:00Z");
      const r1 = reviewCard("fc-test-1", Rating.Good, now);
      expect(r1.justCompletedDailyGoal).toBe(false);

      const r2 = reviewCard("fc-test-2", Rating.Good, now);
      expect(r2.justCompletedDailyGoal).toBe(true);
      expect(dailyStatus.value.isGoalMet).toBe(true);
      expect(dailyStatus.value.prompt).toContain("🎉 Daily Goal Met!");
    });

    it("prioritizes due reviewed cards before brand-new cards in dueQueue", () => {
      // Preset card 1 as reviewed and due in the past
      const past = new Date("2026-01-01T00:00:00Z").toISOString();
      const stored = {
        "fc-test-3": {
          due: past,
          stability: 2,
          difficulty: 3,
          scheduled_days: 1,
          reps: 2,
          lapses: 0,
          state: State.Review,
          last_review: past,
        },
      };
      localStorage.setItem(FLASHCARDS_STORAGE_KEY, JSON.stringify(stored));

      const { dueQueue } = useFlashcards({
        initialItems: MOCK_ITEMS,
      });

      // Reviewed due card "fc-test-3" should be at the front, followed by new cards
      expect(dueQueue.value[0].id).toBe("fc-test-3");
      expect(dueQueue.value[0].isNew).toBe(false);
      expect(dueQueue.value[1].isNew).toBe(true);
    });

    it("resetAll clears all stored cards and daily progress", () => {
      const { reviewCard, resetAll, stats, dailyStatus } = useFlashcards({
        initialItems: MOCK_ITEMS,
      });

      reviewCard("fc-test-1", Rating.Good);
      expect(stats.value.learnedCount).toBe(1);
      expect(dailyStatus.value.reviewedToday).toBe(1);

      resetAll();
      expect(stats.value.learnedCount).toBe(0);
      expect(dailyStatus.value.reviewedToday).toBe(0);
      expect(localStorage.getItem(FLASHCARDS_STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem(FLASHCARDS_DAILY_KEY)).toBeNull();
    });
  });
});
