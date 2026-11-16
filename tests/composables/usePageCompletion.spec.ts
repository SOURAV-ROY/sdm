import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  normalizePagePath,
  getPageCompletionKey,
  readPageCompletion,
  writePageCompletion,
  usePageCompletion,
  PAGE_COMPLETED_KEY_PREFIX,
} from "../../.vitepress/theme/composables/usePageCompletion";
import { PROGRESS_STORAGE_KEY } from "../../.vitepress/theme/composables/useProgress";
import { ref } from "vue";

describe("usePageCompletion composable (Task 3.1.1)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe("normalizePagePath()", () => {
    it("strips leading slashes", () => {
      expect(normalizePagePath("/01-foundations/clustering")).toBe(
        "01-foundations/clustering"
      );
    });

    it("strips trailing .html extension", () => {
      expect(
        normalizePagePath("/01-foundations/clustering-fundamentals.html")
      ).toBe("01-foundations/clustering-fundamentals");
    });

    it("strips trailing .md extension", () => {
      expect(normalizePagePath("02-scalability/load-balancing.md")).toBe(
        "02-scalability/load-balancing"
      );
    });

    it("strips query parameters and URL hashes", () => {
      expect(
        normalizePagePath("/03-databases/database-sharding?tab=1#heading-2")
      ).toBe("03-databases/database-sharding");
    });

    it("returns 'index' for root path '/' or empty string", () => {
      expect(normalizePagePath("/")).toBe("index");
      expect(normalizePagePath("")).toBe("");
      expect(normalizePagePath("   ")).toBe("");
    });
  });

  describe("getPageCompletionKey()", () => {
    it("prepends sdm:completed: to normalized path", () => {
      expect(
        getPageCompletionKey("/01-foundations/clustering-fundamentals.html")
      ).toBe("sdm:completed:01-foundations/clustering-fundamentals");
    });

    it("handles root path", () => {
      expect(getPageCompletionKey("/")).toBe("sdm:completed:index");
    });
  });

  describe("readPageCompletion() and writePageCompletion()", () => {
    const testPath = "01-foundations/clustering";

    it("returns completed: false when key does not exist", () => {
      const res = readPageCompletion(testPath);
      expect(res.completed).toBe(false);
      expect(res.completedAt).toBeUndefined();
    });

    it("writes and reads back JSON record under sdm:completed:<path>", () => {
      const ts = 1700000000000;
      writePageCompletion(testPath, true, ts);

      const raw = localStorage.getItem(`sdm:completed:${testPath}`);
      expect(raw).not.toBeNull();

      const parsed = JSON.parse(raw!);
      expect(parsed.completed).toBe(true);
      expect(parsed.completedAt).toBe(ts);

      const record = readPageCompletion(testPath);
      expect(record.completed).toBe(true);
      expect(record.completedAt).toBe(ts);
    });

    it("removes localStorage item when marked incomplete", () => {
      writePageCompletion(testPath, true);
      expect(localStorage.getItem(`sdm:completed:${testPath}`)).not.toBeNull();

      writePageCompletion(testPath, false);
      expect(localStorage.getItem(`sdm:completed:${testPath}`)).toBeNull();

      const record = readPageCompletion(testPath);
      expect(record.completed).toBe(false);
    });

    it("correctly parses legacy boolean strings 'true' and 'false'", () => {
      localStorage.setItem(`sdm:completed:${testPath}`, "true");
      expect(readPageCompletion(testPath).completed).toBe(true);

      localStorage.setItem(`sdm:completed:${testPath}`, "false");
      expect(readPageCompletion(testPath).completed).toBe(false);
    });

    it("handles corrupted JSON gracefully without crashing", () => {
      localStorage.setItem(`sdm:completed:${testPath}`, "{invalid-json");
      expect(readPageCompletion(testPath).completed).toBe(false);
    });

    it("synchronizes with useProgress store (sdm:progress)", () => {
      writePageCompletion("04-caching/caching", true);
      const progressRaw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      expect(progressRaw).not.toBeNull();
      const progressState = JSON.parse(progressRaw!);
      expect(progressState.completed["04-caching/caching"]).toBeDefined();

      writePageCompletion("04-caching/caching", false);
      const updatedRaw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      const updatedState = JSON.parse(updatedRaw!);
      expect(updatedState.completed["04-caching/caching"]).toBeUndefined();
    });
  });

  describe("usePageCompletion() in Vue context", () => {
    it("initializes reactive state from localStorage", () => {
      const pathRef = ref("/01-foundations/clustering.html");
      writePageCompletion("01-foundations/clustering", true, 1700000000000);

      const { isCompleted, completedAt, currentPath } =
        usePageCompletion(pathRef);

      expect(currentPath.value).toBe("01-foundations/clustering");
      expect(isCompleted.value).toBe(true);
      expect(completedAt.value).toBe(1700000000000);
    });

    it("toggles completion state back and forth", () => {
      const pathRef = ref("03-databases/database-sharding");
      const { isCompleted, toggle } = usePageCompletion(pathRef);

      expect(isCompleted.value).toBe(false);

      // Toggle to complete
      const newState1 = toggle();
      expect(newState1).toBe(true);
      expect(isCompleted.value).toBe(true);
      expect(
        localStorage.getItem("sdm:completed:03-databases/database-sharding")
      ).not.toBeNull();

      // Toggle back to incomplete
      const newState2 = toggle();
      expect(newState2).toBe(false);
      expect(isCompleted.value).toBe(false);
      expect(
        localStorage.getItem("sdm:completed:03-databases/database-sharding")
      ).toBeNull();
    });

    it("reacts dynamically when page path changes", () => {
      writePageCompletion("01-foundations/page-a", true);
      writePageCompletion("01-foundations/page-b", false);

      const pathRef = ref("01-foundations/page-a");
      const { isCompleted } = usePageCompletion(pathRef);

      expect(isCompleted.value).toBe(true);

      pathRef.value = "01-foundations/page-b";
      expect(isCompleted.value).toBe(false);
    });
  });
});
