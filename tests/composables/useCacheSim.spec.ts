import { describe, it, expect } from "vitest";
import { CacheSimulator } from "../../.vitepress/theme/composables/useCacheSim";

describe("useCacheSim composable (CacheSimulator)", () => {
  describe("Basic GET / SET and Hit Rate", () => {
    it("records hits and misses properly", () => {
      const cache = new CacheSimulator(3, "LRU");
      expect(cache.hitRate).toBe(0);

      cache.set("a", "1");
      const hitRes = cache.get("a");
      expect(hitRes.status).toBe("HIT");
      expect(hitRes.value).toBe("1");
      expect(cache.hits).toBe(1);

      const missRes = cache.get("b");
      expect(missRes.status).toBe("MISS");
      expect(cache.misses).toBe(1);

      // 1 hit out of 2 = 50%
      expect(cache.hitRate).toBe(50);
    });

    it("updates existing key without evicting", () => {
      const cache = new CacheSimulator(2, "LRU");
      cache.set("a", "1");
      const updateRes = cache.set("a", "updated");
      expect(updateRes.status).toBe("UPDATED");
      expect(cache.get("a").value).toBe("updated");
      expect(cache.entries.size).toBe(1);
    });
  });

  describe("LRU Eviction (matches canonical JS example in caching.md)", () => {
    it("evicts least recently used key when full", () => {
      const cache = new CacheSimulator(3, "LRU");
      cache.set("a", "1");
      cache.set("b", "2");
      cache.set("c", "3");

      // Access "a" -> moves "a" to MRU. Order now: b (LRU), c, a (MRU)
      cache.get("a");

      // Insert "d" -> "b" should be evicted
      const res = cache.set("d", "4");
      expect(res.status).toBe("EVICTED");
      expect(res.evictedEntry?.key).toBe("b");

      // Verify "b" is gone, "a", "c", "d" are present
      expect(cache.get("b").status).toBe("MISS");
      expect(cache.get("a").status).toBe("HIT");
      expect(cache.get("c").status).toBe("HIT");
      expect(cache.get("d").status).toBe("HIT");
    });
  });

  describe("LFU Eviction", () => {
    it("evicts least frequently accessed key", () => {
      const cache = new CacheSimulator(3, "LFU");
      cache.set("a", "1");
      cache.set("b", "2");
      cache.set("c", "3");

      // Access "a" 3 times
      cache.get("a");
      cache.get("a");
      cache.get("a");

      // Access "c" 2 times
      cache.get("c");
      cache.get("c");

      // "b" has only 1 access (from initial set). Insert "d" -> "b" evicted!
      const res = cache.set("d", "4");
      expect(res.status).toBe("EVICTED");
      expect(res.evictedEntry?.key).toBe("b");

      expect(cache.get("b").status).toBe("MISS");
      expect(cache.get("a").status).toBe("HIT");
    });
  });

  describe("FIFO Eviction", () => {
    it("evicts oldest inserted key regardless of accesses", () => {
      const cache = new CacheSimulator(2, "FIFO");
      cache.set("first", "1");
      cache.set("second", "2");

      // Repeatedly access "first"
      cache.get("first");
      cache.get("first");

      // Insert "third" -> "first" is still oldest inserted, so it gets evicted
      const res = cache.set("third", "3");
      expect(res.status).toBe("EVICTED");
      expect(res.evictedEntry?.key).toBe("first");
      expect(cache.get("first").status).toBe("MISS");
    });
  });

  describe("Clear and Order", () => {
    it("clears all state", () => {
      const cache = new CacheSimulator(3, "LRU");
      cache.set("a", "1");
      cache.get("a");
      cache.clear();

      expect(cache.entries.size).toBe(0);
      expect(cache.hits).toBe(0);
      expect(cache.misses).toBe(0);
      expect(cache.evictions).toBe(0);
    });

    it("returns entries in MRU to LRU order", () => {
      const cache = new CacheSimulator(3, "LRU");
      cache.set("a", "1");
      cache.set("b", "2");
      cache.set("c", "3");
      cache.get("a"); // "a" is now MRU

      const order = cache.getEntriesInOrder().map((e) => e.key);
      expect(order[0]).toBe("a");
      expect(order[order.length - 1]).toBe("b");
    });
  });
});
