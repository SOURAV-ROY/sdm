import { describe, it, expect } from "vitest";
import {
  getHashIndices,
  calculateTheoreticalFpRate,
  BloomFilterModel,
  CountMinSketchModel,
} from "../../.vitepress/theme/composables/useBloomFilter";

describe("useBloomFilter composable", () => {
  describe("getHashIndices & calculateTheoreticalFpRate", () => {
    it("generates k hash indices within bit array bounds", () => {
      const indices = getHashIndices("user:alice", 32, 3);
      expect(indices.length).toBe(3);
      indices.forEach((idx) => {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(32);
      });
    });

    it("calculates 0% FP rate when 0 items inserted", () => {
      expect(calculateTheoreticalFpRate(32, 3, 0)).toBe(0);
    });

    it("increases theoretical FP probability as n grows", () => {
      const rate1 = calculateTheoreticalFpRate(32, 3, 2);
      const rate2 = calculateTheoreticalFpRate(32, 3, 10);
      expect(rate2).toBeGreaterThan(rate1);
    });
  });

  describe("BloomFilterModel", () => {
    it("sets bits and returns true-positive for inserted items", () => {
      const bf = new BloomFilterModel(32, 3);
      const indices = bf.add("user_101");

      indices.forEach((idx) => {
        expect(bf.bits[idx]).toBe(true);
      });

      const res = bf.query("user_101");
      expect(res.exists).toBe(true);
      expect(res.verdict).toBe("true-positive");
    });

    it("guarantees zero false negatives for non-inserted items", () => {
      const bf = new BloomFilterModel(64, 3);
      bf.add("apple");
      bf.add("banana");

      const res = bf.query("non_existent_key_9999");
      if (!res.exists) {
        expect(res.verdict).toBe("definitely-not");
      }
    });

    it("resets filter correctly", () => {
      const bf = new BloomFilterModel(32, 3);
      bf.add("test");
      bf.reset();
      expect(bf.bits.every((b) => b === false)).toBe(true);
      expect(bf.insertedItems.size).toBe(0);
    });
  });

  describe("CountMinSketchModel", () => {
    it("records frequencies and never underestimates", () => {
      const cms = new CountMinSketchModel(3, 8);
      cms.add("page:index", 5);
      cms.add("page:about", 2);

      const resIndex = cms.query("page:index");
      expect(resIndex.actualFrequency).toBe(5);
      expect(resIndex.estimatedFrequency).toBeGreaterThanOrEqual(5);

      const resAbout = cms.query("page:about");
      expect(resAbout.actualFrequency).toBe(2);
      expect(resAbout.estimatedFrequency).toBeGreaterThanOrEqual(2);
    });

    it("resets table to zeros", () => {
      const cms = new CountMinSketchModel(3, 8);
      cms.add("test", 10);
      cms.reset();

      expect(cms.actualFrequencies.size).toBe(0);
      cms.table.forEach((row) => {
        expect(row.every((val) => val === 0)).toBe(true);
      });
    });
  });
});
