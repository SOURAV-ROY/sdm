import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ProfilePage from "../../.vitepress/theme/components/ProfilePage.vue";
import {
  ACHIEVEMENT_DEFINITIONS,
  ACHIEVEMENTS_STORAGE_KEY,
} from "../../.vitepress/theme/composables/useAchievements";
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

describe("<ProfilePage /> — inline tracking controls", () => {
  it("renders the three badges in an Enable tracking section", () => {
    wrapper = mountProfile();
    const section = wrapper.find(".sdm-profile__tracking");
    expect(section.exists()).toBe(true);
    expect(wrapper.text()).toContain("Enable tracking");
    expect(section.find(".sdm-xp-badge").exists()).toBe(true);
    expect(section.find(".sdm-streak-badge").exists()).toBe(true);
    expect(section.find(".sdm-achievements").exists()).toBe(true);
  });

  it("shows an opt-in button for each system when nothing is enabled", () => {
    wrapper = mountProfile();
    expect(wrapper.find(".sdm-xp-badge__enable").text()).toContain("Enable XP");
    expect(wrapper.find(".sdm-streak-badge__enable").text()).toContain(
      "Enable streak"
    );
    expect(wrapper.find(".sdm-achievements__enable").text()).toContain(
      "Enable achievements"
    );
  });

  it("enabling XP from the profile persists the flag and refreshes the summary", async () => {
    wrapper = mountProfile();
    await wrapper.find(".sdm-xp-badge__enable").trigger("click");

    expect(localStorage.getItem("sdm:xp:enabled")).toBe("true");
    expect(wrapper.find(".sdm-xp-badge__on").exists()).toBe(true);
  });

  it("enabling the streak records today's visit", async () => {
    wrapper = mountProfile();
    await wrapper.find(".sdm-streak-badge__enable").trigger("click");

    expect(localStorage.getItem("sdm:streak:enabled")).toBe("true");
    expect(wrapper.text()).toContain("1 day streak");
  });

  it("enabling achievements opens the panel inline", async () => {
    wrapper = mountProfile();
    await wrapper.find(".sdm-achievements__enable").trigger("click");

    expect(localStorage.getItem("sdm:achievements:enabled")).toBe("true");
    const panel = wrapper.find(".sdm-achievements__panel");
    expect(panel.exists()).toBe(true);
    expect(panel.findAll(".sdm-achievements__item")).toHaveLength(
      ACHIEVEMENT_DEFINITIONS.length
    );
  });

  it("explains that tracking only runs while this page is open", () => {
    wrapper = mountProfile();
    expect(wrapper.find(".sdm-profile__lead").text()).toContain(
      "only active while this page is open"
    );
  });
});

describe("gamification badges — no longer global chrome", () => {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
  const index = read(".vitepress/theme/index.ts");

  it("does not mount the badges in layout-bottom", () => {
    const layoutBottom = index.slice(
      index.indexOf('"layout-bottom"'),
      index.indexOf('"sidebar-nav-before"')
    );
    expect(layoutBottom).not.toContain("XPBadge");
    expect(layoutBottom).not.toContain("StreakBadge");
    expect(layoutBottom).not.toContain("AchievementBadge");
  });

  it("does not eagerly import the badge components", () => {
    // They now load with the ProfilePage chunk instead of the shared theme
    // chunk, so no content page downloads them.
    for (const name of ["XPBadge", "StreakBadge", "AchievementBadge"]) {
      expect(index).not.toMatch(new RegExp(`import ${name} from`));
    }
  });

  it("does not reference the badges anywhere in the theme entry", () => {
    // Guards against a dangling `app.component("XPBadge", XPBadge)` left
    // behind after the import was removed — that would be a build error.
    for (const name of ["XPBadge", "StreakBadge", "AchievementBadge"]) {
      expect(index).not.toContain(name);
    }
  });

  it("renders the badges as flow content, not fixed overlays", () => {
    for (const [file, selector] of [
      ["XPBadge.vue", ".sdm-xp-badge {"],
      ["StreakBadge.vue", ".sdm-streak-badge {"],
      ["AchievementBadge.vue", ".sdm-achievements {"],
    ] as const) {
      const css = read(`.vitepress/theme/components/${file}`);
      const rule = css.slice(css.indexOf(selector));
      expect(rule.slice(0, rule.indexOf("}"))).not.toContain("position: fixed");
    }
  });
});
