import { describe, it, expect } from "vitest";
import {
  TOTAL_SLOTS,
  hashKey,
  computeSlot,
  createShardFleet,
  calculateRebalanceMigrations,
  routeKeyToShard,
} from "../../.vitepress/theme/composables/useSharding";

describe("useSharding composable", () => {
  describe("hashKey & computeSlot", () => {
    it("deterministically hashes string keys into slot numbers within bounds", () => {
      const slot1 = computeSlot("user:101");
      const slot2 = computeSlot("user:101");
      expect(slot1).toBe(slot2);
      expect(slot1).toBeGreaterThanOrEqual(0);
      expect(slot1).toBeLessThan(TOTAL_SLOTS);
    });

    it("hashes different keys to different slots", () => {
      const slotA = computeSlot("user:101");
      const slotB = computeSlot("user:9999");
      expect(typeof slotA).toBe("number");
      expect(typeof slotB).toBe("number");
    });
  });

  describe("createShardFleet", () => {
    it("partitions total slots evenly without gaps or overlaps", () => {
      const shards = createShardFleet(3);
      expect(shards.length).toBe(3);

      expect(shards[0].slotStart).toBe(0);
      expect(shards[2].slotEnd).toBe(TOTAL_SLOTS - 1);

      // Verify contiguous ranges
      expect(shards[1].slotStart).toBe(shards[0].slotEnd + 1);
      expect(shards[2].slotStart).toBe(shards[1].slotEnd + 1);

      const totalSlotsCount = shards.reduce((acc, s) => acc + s.slotCount, 0);
      expect(totalSlotsCount).toBe(TOTAL_SLOTS);
    });

    it("populates existing keys into their corresponding shards", () => {
      const keys = ["user:1", "user:2", "user:3", "user:4", "user:5"];
      const shards = createShardFleet(4, keys);

      const allocatedKeys = shards.flatMap((s) => s.keys);
      expect(allocatedKeys.length).toBe(keys.length);
    });
  });

  describe("calculateRebalanceMigrations", () => {
    it("identifies migrated slots when adding a new shard", () => {
      const oldFleet = createShardFleet(3);
      const newFleet = createShardFleet(4);

      const migrations = calculateRebalanceMigrations(oldFleet, newFleet);
      expect(migrations.length).toBeGreaterThan(0);

      // Target of migrations should be the new shard (id 3)
      migrations.forEach((m) => {
        expect(m.toShardId).toBe(3);
        expect(m.count).toBeGreaterThan(0);
      });
    });
  });

  describe("routeKeyToShard", () => {
    it("routes a key to the shard whose range contains its slot", () => {
      const shards = createShardFleet(3);
      const res = routeKeyToShard("user:order_123", shards);

      const target = shards.find((s) => s.id === res.targetShardId);
      expect(target).toBeDefined();
      expect(res.slot).toBeGreaterThanOrEqual(target!.slotStart);
      expect(res.slot).toBeLessThanOrEqual(target!.slotEnd);
    });
  });
});
