import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import ProfilePage from "../../.vitepress/theme/components/ProfilePage.vue";
import { ACHIEVEMENTS_STORAGE_KEY } from "../../.vitepress/theme/composables/useAchievements";
import { PROGRESS_STORAGE_KEY } from "../../.vitepress/theme/composables/useProgress";
import { QUIZ_STORAGE_KEY } from "../../.vitepress/theme/composables/useQuiz";
import { STREAK_STORAGE_KEY } from "../../.vitepress/theme/composables/useStreak";
import { XP_STORAGE_KEY } from "../../.vitepress/theme/composables/useXp";

let wrapper: VueWrapper | undefined;
const T = 1_700_000_000_000;

function seedAll() {
  localStorage.setItem(
    XP_STORAGE_KEY,
    JSON.stringify({
      total: 60,
      awards: {
        "page:01-foundations/networking": {
          id: "page:01-foundations/networking",
          source: "page",
          amount: 10,
          awardedAt: T,
        },
        "quiz:dns": {
          id: "quiz:dns",
          source: "quiz",
          amount: 25,
          awardedAt: T + 1,
        },
      },
    })
  );
  localStorage.setItem(
    STREAK_STORAGE_KEY,
    JSON.stringify({ count: 3, lastVisit: "2026-11-19", best: 5 })
  );
  localStorage.setItem(
    ACHIEVEMENTS_STORAGE_KEY,
    JSON.stringify({ unlocked: { "first-steps": T + 2 }, vizInteractions: 4 })
  );
  localStorage.setItem(
    QUIZ_STORAGE_KEY,
    JSON.stringify({
      records: {
        dns: {
          quizId: "dns",
          score: 5,
          total: 5,
          percentage: 100,
          passed: true,
          completedAt: T + 1,
          answers: {},
        },
      },
    })
  );
  localStorage.setItem(
    PROGRESS_STORAGE_KEY,
    JSON.stringify({
      completed: { "01-foundations/networking": { completedAt: T } },
    })
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  localStorage.clear();
});

// The heatmap/leaderboard are separately tested child components; stub them
// here so PageProfile tests stay isolated and warning-free.
const stubs = {
  ContributionHeatmap: { template: '<div class="sdm-heatmap" />' },
  LeaderboardPanel: { template: '<div class="sdm-leaderboard" />' },
};
function mountProfile() {
  return mount(ProfilePage, { global: { stubs } });
}
describe("<ProfilePage /> Component (Task 3.2.4)", () => {
  it("renders the four sections with no data", () => {
    wrapper = mountProfile();
    expect(wrapper.text()).toContain("Summary");
    expect(wrapper.text()).toContain("Badges");
    expect(wrapper.text()).toContain("Recent activity");
    expect(wrapper.text()).toContain("Data & privacy");
  });

  it("shows zero stats and an empty-activity hint when nothing is stored", () => {
    wrapper = mountProfile();
    expect(wrapper.text()).toContain("0");
    expect(wrapper.find(".sdm-profile__empty").exists()).toBe(true);
  });

  it("renders the aggregated summary from localStorage", () => {
    seedAll();
    wrapper = mountProfile();
    const stats = wrapper.findAll(".sdm-profile__stat").map((n) => n.text());
    expect(stats.some((s) => s.includes("60") && s.includes("Total XP"))).toBe(
      true
    );
    expect(stats.some((s) => s.includes("Day streak"))).toBe(true);
    expect(stats.some((s) => s.includes("Badges"))).toBe(true);
    expect(wrapper.text()).toContain("Viz interactions");
  });

  it("lists all five badges with unlocked/locked states", () => {
    seedAll();
    wrapper = mountProfile();
    const items = wrapper.findAll(".sdm-profile__badge");
    expect(items).toHaveLength(5);
    expect(wrapper.findAll(".sdm-profile__badge.is-unlocked")).toHaveLength(1);
    expect(wrapper.text()).toContain("First Steps");
    expect(wrapper.text()).toContain("Polyglot");
  });

  it("shows recent activity entries sorted and labelled", () => {
    seedAll();
    wrapper = mountProfile();
    const events = wrapper.findAll(".sdm-profile__event");
    expect(events.length).toBeGreaterThan(0);
    expect(events[0].text()).toMatch(/Page|Quiz|Badge|Visualizer|Visit/);
    expect(
      wrapper.find(".sdm-profile__event time").attributes("datetime")
    ).toBeDefined();
  });

  it("offers Show more when more than 8 activities exist", () => {
    const awards: Record<string, unknown> = {};
    for (let i = 0; i < 12; i += 1) {
      awards[`page:p${i}`] = {
        id: `page:p${i}`,
        source: "page",
        amount: 10,
        awardedAt: T + i,
      };
    }
    localStorage.setItem(
      XP_STORAGE_KEY,
      JSON.stringify({ total: 120, awards })
    );
    wrapper = mountProfile();
    expect(wrapper.findAll(".sdm-profile__event")).toHaveLength(8);

    const more = wrapper.find(".sdm-profile__more");
    expect(more.exists()).toBe(true);
    return more.trigger("click").then(() => {
      expect(wrapper!.findAll(".sdm-profile__event")).toHaveLength(12);
    });
  });

  it("exports JSON via a download anchor and announces success", () => {
    const create = vi.fn(() => "blob:x");
    const revoke = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: create,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revoke,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    wrapper = mountProfile();
    return wrapper
      .find(".sdm-profile__export")
      .trigger("click")
      .then(() => {
        expect(create).toHaveBeenCalled();
        expect(click).toHaveBeenCalled();
        expect(revoke).toHaveBeenCalledWith("blob:x");
        expect(wrapper!.find(".sdm-profile__status").text()).toContain(
          "Download started"
        );
      });
  });

  it("uses an accessible live status region for export feedback", () => {
    wrapper = mountProfile();
    const status = wrapper.find(".sdm-profile__status");
    expect(status.attributes("role")).toBe("status");
    expect(status.attributes("aria-live")).toBe("polite");
  });

  it("mounts without a VitePress app context", () => {
    expect(() => mountProfile()).not.toThrow();
  });
});
