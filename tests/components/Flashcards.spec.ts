import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import Flashcards from "../../.vitepress/theme/components/Flashcards.vue";
import { Rating } from "../../.vitepress/theme/composables/useFlashcards";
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
];

describe("<Flashcards /> Component (Task 3.1.3)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders the daily goal banner and active card front", () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: MOCK_ITEMS,
        dailyGoal: 10,
      },
    });

    // Check prompt and progress bar
    expect(wrapper.find(".sdm-flashcards__prompt-title").text()).toContain(
      "🎯 Daily Goal: Review 10 flashcards (0/10 completed today)"
    );
    expect(
      wrapper
        .find(".sdm-flashcards__progress-track")
        .attributes("aria-valuenow")
    ).toBe("0");

    // Check card front
    expect(wrapper.find(".sdm-flashcards__term").text()).toBe("CAP Theorem");
    expect(wrapper.find(".sdm-flashcards__question").text()).toBe(
      "What does CAP state?"
    );
    expect(wrapper.find(".sdm-flashcards__status-badge").text()).toBe(
      "New Card"
    );
    expect(wrapper.find(".sdm-flashcards__card").classes()).not.toContain(
      "is-flipped"
    );
  });

  it("flips the card when clicking card or flip button", async () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: MOCK_ITEMS,
      },
    });

    const card = wrapper.find(".sdm-flashcards__card");
    await card.trigger("click");
    expect(card.classes()).toContain("is-flipped");

    // Check that card back definition and callouts are rendered
    expect(wrapper.find(".sdm-flashcards__definition").text()).toBe(
      "Consistency, Availability, Partition Tolerance."
    );
    expect(wrapper.find(".sdm-flashcards__callout--insight").text()).toContain(
      "Partitions are inevitable."
    );

    // Flip back
    await wrapper.find(".sdm-flashcards__flip-action-btn").trigger("click");
    expect(card.classes()).not.toContain("is-flipped");
  });

  it("handles rating buttons and updates daily review progress", async () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: MOCK_ITEMS,
        dailyGoal: 5,
      },
    });

    // Flip to back first
    await wrapper.find(".sdm-flashcards__card").trigger("click");

    // Click "Good" rating (button 3)
    const goodBtn = wrapper.find(".sdm-flashcards__rate-btn--good");
    expect(goodBtn.exists()).toBe(true);
    await goodBtn.trigger("click");

    // Daily progress should have incremented
    expect(wrapper.find(".sdm-flashcards__prompt-title").text()).toContain(
      "1/5 completed today"
    );
    expect(
      wrapper
        .find(".sdm-flashcards__progress-track")
        .attributes("aria-valuenow")
    ).toBe("1");
  });

  it("navigates between cards with next and prev buttons", async () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: MOCK_ITEMS,
      },
    });

    expect(wrapper.find(".sdm-flashcards__term").text()).toBe("CAP Theorem");
    expect(wrapper.find(".sdm-flashcards__counter").text()).toBe("Card 1 of 2");

    // Click Next
    const nextBtn = wrapper.findAll(".sdm-flashcards__nav-btn")[1];
    await nextBtn.trigger("click");
    expect(wrapper.find(".sdm-flashcards__term").text()).toBe(
      "Consistent Hashing"
    );
    expect(wrapper.find(".sdm-flashcards__counter").text()).toBe("Card 2 of 2");

    // Click Prev
    const prevBtn = wrapper.findAll(".sdm-flashcards__nav-btn")[0];
    await prevBtn.trigger("click");
    expect(wrapper.find(".sdm-flashcards__term").text()).toBe("CAP Theorem");
  });

  it("supports keyboard navigation: Space to flip, Arrows to navigate", async () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: MOCK_ITEMS,
      },
    });

    const root = wrapper.find(".sdm-flashcards");

    // Space flips
    await root.trigger("keydown", { key: " " });
    expect(wrapper.find(".sdm-flashcards__card").classes()).toContain(
      "is-flipped"
    );

    // ArrowRight moves next
    await root.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.find(".sdm-flashcards__term").text()).toBe(
      "Consistent Hashing"
    );

    // Space flips
    await root.trigger("keydown", { key: " " });
    expect(wrapper.find(".sdm-flashcards__card").classes()).toContain(
      "is-flipped"
    );

    // Number key '3' rates Good
    await root.trigger("keydown", { key: "3" });
    expect(wrapper.find(".sdm-flashcards__prompt-title").text()).toContain(
      "1/10 completed today"
    );
  });

  it("filters cards by category tabs", async () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: MOCK_ITEMS,
      },
    });

    // Find category buttons
    const catButtons = wrapper.findAll(".sdm-flashcards__cat-btn");
    expect(catButtons.length).toBe(3); // All, Foundations, Scalability

    // Click Scalability
    const scalabilityBtn = catButtons.find((b) =>
      b.text().includes("Scalability")
    );
    expect(scalabilityBtn).toBeDefined();
    await scalabilityBtn!.trigger("click");

    expect(wrapper.find(".sdm-flashcards__term").text()).toBe(
      "Consistent Hashing"
    );
    expect(wrapper.find(".sdm-flashcards__counter").text()).toBe("Card 1 of 1");
  });

  it("shows empty state when no cards match or are due", async () => {
    const wrapper = mount(Flashcards, {
      props: {
        items: [],
      },
    });

    expect(wrapper.find(".sdm-flashcards__empty").exists()).toBe(true);
    expect(wrapper.find(".sdm-flashcards__empty-title").text()).toBe(
      "All Caught Up!"
    );
  });
});
