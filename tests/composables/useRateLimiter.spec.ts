import { describe, it, expect } from "vitest";
import {
  evaluateTokenBucket,
  evaluateLeakyBucket,
  evaluateFixedWindow,
  evaluateSlidingWindow,
} from "../../.vitepress/theme/composables/useRateLimiter";

describe("useRateLimiter composable", () => {
  describe("Token Bucket", () => {
    it("allows request when sufficient tokens available", () => {
      const res = evaluateTokenBucket(5, 10, 2, 0, 1);
      expect(res.result.allowed).toBe(true);
      expect(res.result.statusCode).toBe(200);
      expect(res.newTokens).toBe(4);
    });

    it("rejects request with 429 when tokens depleted", () => {
      const res = evaluateTokenBucket(0, 10, 2, 0, 1);
      expect(res.result.allowed).toBe(false);
      expect(res.result.statusCode).toBe(429);
      expect(res.newTokens).toBe(0);
    });

    it("refills tokens over elapsed time up to capacity", () => {
      // 2 tokens/sec * 3000ms = 6 tokens added
      const res = evaluateTokenBucket(2, 10, 2, 3000, 1);
      // 2 + 6 = 8, minus 1 cost = 7
      expect(res.result.allowed).toBe(true);
      expect(res.newTokens).toBe(7);

      // Capped at capacity
      const capped = evaluateTokenBucket(8, 10, 2, 5000, 1);
      expect(capped.newTokens).toBe(9); // min(10, 8+10) - 1 = 9
    });
  });

  describe("Leaky Bucket", () => {
    it("allows request when queue has space", () => {
      const res = evaluateLeakyBucket(2, 5, 1, 0, 1);
      expect(res.result.allowed).toBe(true);
      expect(res.result.statusCode).toBe(200);
      expect(res.newWater).toBe(3);
    });

    it("rejects request when capacity exceeded", () => {
      const res = evaluateLeakyBucket(5, 5, 1, 0, 1);
      expect(res.result.allowed).toBe(false);
      expect(res.result.statusCode).toBe(429);
      expect(res.newWater).toBe(5);
    });

    it("leaks water at constant rate over elapsed time", () => {
      // 4 units of water - 2 seconds * 1/sec leak = 2 units, + 1 new request = 3 units
      const res = evaluateLeakyBucket(4, 5, 1, 2000, 1);
      expect(res.result.allowed).toBe(true);
      expect(res.newWater).toBe(3);
    });
  });

  describe("Fixed Window", () => {
    const windowSize = 5000;
    const startTime = 10000;

    it("allows requests under the window limit", () => {
      const res = evaluateFixedWindow(
        startTime,
        2,
        5,
        windowSize,
        startTime + 1000,
        1
      );
      expect(res.result.allowed).toBe(true);
      expect(res.newCount).toBe(3);
    });

    it("rejects request when window limit reached", () => {
      const res = evaluateFixedWindow(
        startTime,
        5,
        5,
        windowSize,
        startTime + 2000,
        1
      );
      expect(res.result.allowed).toBe(false);
      expect(res.result.statusCode).toBe(429);
      expect(res.newCount).toBe(5);
    });

    it("resets counter when new window arrives", () => {
      const res = evaluateFixedWindow(
        startTime,
        5,
        5,
        windowSize,
        startTime + 6000,
        1
      );
      expect(res.result.allowed).toBe(true);
      expect(res.newCount).toBe(1);
      expect(res.newWindowStart).toBe(startTime + 6000);
    });
  });

  describe("Sliding Window", () => {
    const windowSize = 5000;
    const now = 20000;

    it("allows request and records timestamp", () => {
      const timestamps = [now - 3000, now - 1000];
      const res = evaluateSlidingWindow(timestamps, 3, windowSize, now);
      expect(res.result.allowed).toBe(true);
      expect(res.newTimestamps.length).toBe(3);
    });

    it("rejects when rolling window count reaches limit", () => {
      const timestamps = [now - 4000, now - 3000, now - 1000];
      const res = evaluateSlidingWindow(timestamps, 3, windowSize, now);
      expect(res.result.allowed).toBe(false);
      expect(res.result.statusCode).toBe(429);
    });

    it("evicts old timestamps outside rolling window", () => {
      // One expired (6000ms old), one valid (2000ms old)
      const timestamps = [now - 6000, now - 2000];
      const res = evaluateSlidingWindow(timestamps, 2, windowSize, now);
      expect(res.result.allowed).toBe(true);
      expect(res.newTimestamps).toEqual([now - 2000, now]);
    });
  });
});
